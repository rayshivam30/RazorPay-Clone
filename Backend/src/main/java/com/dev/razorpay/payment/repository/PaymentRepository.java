package com.dev.razorpay.payment.repository;

import com.dev.razorpay.common.enums.PaymentStatus;
import com.dev.razorpay.payment.entity.Payment;
import com.dev.razorpay.payment.dto.response.PaymentOverviewResponse;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.Query;

import java.time.LocalDateTime;
import java.util.List;
import java.util.Optional;
import java.util.Set;
import java.util.UUID;

public interface PaymentRepository extends JpaRepository<Payment, UUID> {
    List<Payment> findByOrder_IdOrderByCreatedAtDesc(UUID orderId);

    Optional<Payment> findByIdAndMerchantId(UUID paymentId, UUID merchantId);

    List<Payment> findByMerchantId(UUID merchantId);

    @Query("""
            select count(p) as attempts,
                   count(case when p.status in :captured then 1 end) as capturedPayments,
                   coalesce(sum(case when p.status in :captured and p.amount.currency = 'INR'
                                     then p.amount.amountUnits else 0 end), 0) as capturedInr,
                   count(case when p.refundedAt is not null or p.status in :refunded then 1 end) as refundedPayments
            from Payment p where p.merchantId = :merchantId
            """)
    PaymentOverviewResponse.Totals overviewTotals(UUID merchantId, Set<PaymentStatus> captured, Set<PaymentStatus> refunded);

    @Query("""
            select cast(coalesce(p.capturedAt, p.createdAt) as LocalDate) as day, sum(p.amount.amountUnits) as total
            from Payment p
            where p.merchantId = :merchantId and p.status in :captured and p.amount.currency = 'INR'
              and coalesce(p.capturedAt, p.createdAt) >= :start and coalesce(p.capturedAt, p.createdAt) < :end
            group by cast(coalesce(p.capturedAt, p.createdAt) as LocalDate)
            order by 1
            """)
    List<PaymentOverviewResponse.CaptureDay> dailyCaptureVolume(UUID merchantId, Set<PaymentStatus> captured,
                                                               LocalDateTime start, LocalDateTime end);

    List<PaymentOverviewResponse.RecentPayment> findTop5ByMerchantIdOrderByCreatedAtDescIdDesc(UUID merchantId);

    List<Payment> findByStatusAndCreatedAtBefore(PaymentStatus paymentStatus, LocalDateTime globalWindow);
}
