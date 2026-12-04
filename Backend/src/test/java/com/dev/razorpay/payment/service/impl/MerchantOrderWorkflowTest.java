package com.dev.razorpay.payment.service.impl;

import com.dev.razorpay.common.entity.Money;
import com.dev.razorpay.common.enums.Environment;
import com.dev.razorpay.common.enums.PaymentMethod;
import com.dev.razorpay.common.enums.PaymentStatus;
import com.dev.razorpay.common.ratelimit.RateLimitResult;
import com.dev.razorpay.common.ratelimit.RateLimiter;
import com.dev.razorpay.merchant.cache.ApiKeyCache;
import com.dev.razorpay.merchant.cache.ApiKeyCacheEntry;
import com.dev.razorpay.operations.service.SettlementService;
import com.dev.razorpay.payment.dto.request.CreateOrderRequest;
import com.dev.razorpay.payment.dto.response.OrderResponse;
import com.dev.razorpay.payment.dto.response.PaymentResponse;
import com.dev.razorpay.payment.entity.Payment;
import com.dev.razorpay.payment.repository.OrderRepository;
import com.dev.razorpay.payment.repository.PaymentRepository;
import com.dev.razorpay.payment.service.OrderService;
import com.dev.razorpay.payment.service.PaymentService;
import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.test.autoconfigure.web.servlet.AutoConfigureMockMvc;
import org.springframework.boot.test.context.SpringBootTest;
import org.springframework.http.HttpHeaders;
import org.springframework.security.crypto.password.PasswordEncoder;
import org.springframework.test.context.ActiveProfiles;
import org.springframework.test.context.bean.override.mockito.MockitoBean;
import org.springframework.test.web.servlet.MockMvc;
import org.springframework.transaction.annotation.Transactional;

import java.time.LocalDate;
import java.util.Optional;
import java.util.UUID;

import static org.assertj.core.api.Assertions.assertThat;
import static org.mockito.ArgumentMatchers.anyInt;
import static org.mockito.ArgumentMatchers.anyLong;
import static org.mockito.ArgumentMatchers.eq;
import static org.mockito.Mockito.when;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.get;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.jsonPath;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.status;

@SpringBootTest
@AutoConfigureMockMvc
@ActiveProfiles("test")
@Transactional
class MerchantOrderWorkflowTest {
    @Autowired private OrderService orders;
    @Autowired private OrderRepository orderRepository;
    @Autowired private PaymentRepository payments;
    @Autowired private SettlementService settlements;
    @Autowired private PaymentService paymentService;
    @Autowired private MockMvc mvc;
    @Autowired private PasswordEncoder encoder;
    @MockitoBean private ApiKeyCache keyCache;
    @MockitoBean private RateLimiter rateLimiter;

    @Test
    void dashboardRoutesReturnThisMerchantsOrdersAndOverview() throws Exception {
        UUID merchant = UUID.randomUUID();
        Payment payment = capturedOrder(merchant);
        capturedOrder(UUID.randomUUID());
        String key = "dashboard-test";
        String secret = "test-secret";
        when(keyCache.get(key)).thenReturn(Optional.of(new ApiKeyCacheEntry(key, encoder.encode(secret),
                null, null, merchant, Environment.TEST, true)));
        when(rateLimiter.check(eq("apikey:" + key), anyInt(), anyLong())).thenReturn(RateLimitResult.allowed(99));
        String authorization = "Basic " + HttpHeaders.encodeBasicAuth(key, secret, null);

        mvc.perform(get("/v1/orders").header(HttpHeaders.AUTHORIZATION, authorization))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.length()").value(1))
                .andExpect(jsonPath("$[0].id").value(payment.getOrder().getId().toString()));
        mvc.perform(get("/v1/payments/overview").param("endDate", payment.getCreatedAt().toLocalDate().toString())
                        .header(HttpHeaders.AUTHORIZATION, authorization))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.totals.attempts").value(1))
                .andExpect(jsonPath("$.totals.capturedInr").value(1500))
                .andExpect(jsonPath("$.dailyVolume[0].total").value(1500))
                .andExpect(jsonPath("$.recentPayments[0].id").value(payment.getId().toString()));
    }

    @Test
    void overviewKeepsAllTimeTotalsAndLimitsDailyVolumeAndRecentRows() {
        UUID merchant = UUID.randomUUID();
        LocalDate today = LocalDate.now();
        var empty = paymentService.overview(merchant, today);
        assertThat(empty.totals().getAttempts()).isZero();
        assertThat(empty.totals().getCapturedInr()).isZero();
        assertThat(empty.dailyVolume()).isEmpty();
        assertThat(empty.recentPayments()).isEmpty();

        capturedOrder(UUID.randomUUID());
        capturedOrder(merchant).setCapturedAt(today.minusDays(7).atStartOfDay());
        Payment partial = capturedOrder(merchant);
        partial.setCapturedAt(today.minusDays(6).atStartOfDay());
        partial.setStatus(PaymentStatus.PARTIALLY_REFUNDED);
        capturedOrder(merchant).setAmount(Money.of(50, "USD"));
        Payment settled = capturedOrder(merchant);
        settled.setStatus(PaymentStatus.SETTLED);
        settled.setRefundedAt(today.atStartOfDay());
        for (int i = 0; i < 3; i++) capturedOrder(merchant).setStatus(PaymentStatus.FAILED);
        payments.flush();

        var result = paymentService.overview(merchant, today);
        assertThat(result.totals().getAttempts()).isEqualTo(7);
        assertThat(result.totals().getCapturedPayments()).isEqualTo(4);
        assertThat(result.totals().getCapturedInr()).isEqualTo(4500);
        assertThat(result.totals().getRefundedPayments()).isEqualTo(2);
        assertThat(result.dailyVolume()).hasSize(2);
        assertThat(result.dailyVolume().get(0).getDay()).isEqualTo(today.minusDays(6));
        assertThat(result.dailyVolume().get(1).getDay()).isEqualTo(today);
        assertThat(result.dailyVolume().get(1).getTotal()).isEqualTo(1500);
        assertThat(result.recentPayments()).hasSize(5);
        assertThat(result.recentPayments().get(0).getStatus()).isEqualTo(PaymentStatus.FAILED);
    }

    @Test
    void merchantCanTraceAndSettleTheirOwnOrder() {
        UUID merchant = UUID.randomUUID();
        UUID otherMerchant = UUID.randomUUID();
        Payment payment = capturedOrder(merchant);
        Payment otherPayment = capturedOrder(otherMerchant);
        UUID orderId = payment.getOrder().getId();

        assertThat(orders.list(merchant)).extracting(OrderResponse::id).containsExactly(orderId);
        assertThat(orders.listPayments(merchant, orderId))
                .extracting(PaymentResponse::id).containsExactly(payment.getId());

        settlements.settleMerchant(merchant);
        assertThat(settlements.getSettlementsByMerchant(merchant)).hasSize(1);
        assertThat(payment.getStatus()).isEqualTo(PaymentStatus.SETTLED);
        assertThat(settlements.getSettlementsByMerchant(otherMerchant)).isEmpty();
        assertThat(otherPayment.getStatus()).isEqualTo(PaymentStatus.CAPTURED);
    }

    private Payment capturedOrder(UUID merchant) {
        Money amount = Money.inr(1500);
        OrderResponse order = orders.create(merchant, new CreateOrderRequest(amount, null, null, null));
        return payments.saveAndFlush(Payment.builder()
                .order(orderRepository.getReferenceById(order.id()))
                .merchantId(merchant)
                .amount(amount)
                .method(PaymentMethod.UPI)
                .idempotencyKey(UUID.randomUUID().toString())
                .status(PaymentStatus.CAPTURED)
                .build());
    }
}
