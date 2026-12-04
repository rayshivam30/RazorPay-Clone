package com.dev.razorpay.payment.dto.response;

import com.dev.razorpay.common.entity.Money;
import com.dev.razorpay.common.enums.PaymentMethod;
import com.dev.razorpay.common.enums.PaymentStatus;
import java.time.LocalDate;
import java.time.LocalDateTime;
import java.util.List;
import java.util.UUID;

public record PaymentOverviewResponse(Totals totals, List<CaptureDay> dailyVolume, List<RecentPayment> recentPayments) {
    public interface Totals {
        long getAttempts();
        long getCapturedPayments();
        long getCapturedInr();
        long getRefundedPayments();
    }

    public interface CaptureDay {
        LocalDate getDay();
        long getTotal();
    }

    public interface RecentPayment {
        UUID getId();
        PaymentMethod getMethod();
        PaymentStatus getStatus();
        Money getAmount();
        LocalDateTime getCreatedAt();
    }
}
