package com.helospark.financialdata.service;

import java.time.LocalDate;
import java.util.List;
import java.util.Optional;

import com.helospark.financialdata.domain.CompanyFinancials;
import com.helospark.financialdata.domain.FinancialsTtm;

public class RatioCalculator {

    public static Optional<Double> calculateCurrentRatio(FinancialsTtm data) {
        if (data.balanceSheet.totalCurrentLiabilities == 0) {
            return Optional.empty();
        }
        return Optional.of((double) data.balanceSheet.totalCurrentAssets / data.balanceSheet.totalCurrentLiabilities);
    }

    public static Optional<Double> calculateQuickRatio(FinancialsTtm data) {
        if (data.balanceSheet.totalCurrentLiabilities == 0) {
            return Optional.empty();
        }
        return Optional.of(((double) data.balanceSheet.cashAndCashEquivalents + data.balanceSheet.shortTermInvestments + data.balanceSheet.netReceivables) / data.balanceSheet.totalCurrentLiabilities);
    }

    public static double calculatePriceToBookRatio(FinancialsTtm data) {
        return calculatePriceToBookRatio(data, data.price);
    }

    public static double calculatePriceToBookRatio(FinancialsTtm data, double price) {
        return price / calculateBookValuePerShare(data);
    }

    public static double calculatePriceToTangibleBookRatio(FinancialsTtm data) {
        double tangibleBookValue = ((double) data.balanceSheet.totalStockholdersEquity - data.balanceSheet.goodwillAndIntangibleAssets) / data.incomeStatement.weightedAverageShsOut;
        return data.price / tangibleBookValue;
    }

    public static double calculateBookValuePerShare(FinancialsTtm data) {
        return (double) data.balanceSheet.totalStockholdersEquity / data.incomeStatement.weightedAverageShsOut;
    }

    public static double calculatePayoutRatio(FinancialsTtm data) {
        return (double) -data.cashFlowTtm.dividendsPaid / data.incomeStatementTtm.netIncome;
    }

    public static Double calculatePriceToEarningsRatio(FinancialsTtm financialsTtm) {
        double result = financialsTtm.price / financialsTtm.incomeStatementTtm.eps;
        if (!Double.isFinite(result)) {
            return null;
        }
        return result;
    }

    public static Double calculatePriceToEarningsRatio(FinancialsTtm financialsTtm, double latestPrice) {
        double result = latestPrice / financialsTtm.incomeStatementTtm.eps;
        if (!Double.isFinite(result)) {
            return null;
        }
        return result;
    }

    public static Double calculatePriceToOpCashflowRatio(Double price, FinancialsTtm data) {
        double opcashFlowPerShare = (double) data.cashFlowTtm.operatingCashFlow / data.incomeStatementTtm.weightedAverageShsOut;
        double result = price / opcashFlowPerShare;
        if (!Double.isFinite(result)) {
            return null;
        }
        return result;
    }

    public static Double calculateEpsExRnd(FinancialsTtm financialsTtm) {
        return ((double) financialsTtm.incomeStatementTtm.netIncome + financialsTtm.incomeStatementTtm.researchAndDevelopmentExpenses)
                / financialsTtm.incomeStatementTtm.weightedAverageShsOut;
    }

    public static Double calculateEpsExAmortization(FinancialsTtm financialsTtm) {
        return ((double) financialsTtm.incomeStatementTtm.netIncome + financialsTtm.incomeStatementTtm.depreciationAndAmortization)
                / financialsTtm.incomeStatementTtm.weightedAverageShsOut;
    }

    public static Double calculatePriceToEarningsRatioExRnd(FinancialsTtm financialsTtm, Double price) {
        double eps = calculateEpsExRnd(financialsTtm);
        double result = price / eps;

        if (!Double.isFinite(result)) {
            return null;
        }

        return result;
    }

    public static Number calculatePriceToEarningsRatioExAmortization(FinancialsTtm financialsTtm, Double price) {
        double eps = calculateEpsExAmortization(financialsTtm);
        double result = price / eps;

        if (!Double.isFinite(result)) {
            return null;
        }

        return result;
    }

    public static double calculateEpsExMns(FinancialsTtm financialsTtm) {
        return ((double) financialsTtm.incomeStatementTtm.netIncome + financialsTtm.incomeStatementTtm.sellingAndMarketingExpenses) / financialsTtm.incomeStatementTtm.weightedAverageShsOut;
    }

    public static Double calculatePriceToEarningsRatioExMns(FinancialsTtm financialsTtm, Double price) {
        double eps = calculateEpsExMns(financialsTtm);
        double result = price / eps;

        if (!Double.isFinite(result)) {
            return null;
        }

        return result;
    }

    public static Double calculatePriceToEarningsRatio(double price, FinancialsTtm financialsTtm) {
        double result = price / (financialsTtm.incomeStatementTtm.eps);
        if (!Double.isFinite(result)) {
            return null;
        }
        return result;
    }

    public static double calculateGrossProfitMargin(FinancialsTtm data) {
        double result = (double) data.incomeStatementTtm.grossProfit / data.incomeStatementTtm.revenue;
        if (!Double.isFinite(result)) {
            return Double.NaN;
        }
        return result;
    }

    public static double calculateNetMargin(FinancialsTtm data) {
        double result = (double) data.incomeStatementTtm.netIncome / data.incomeStatementTtm.revenue;
        if (!Double.isFinite(result)) {
            return Double.NaN;
        }
        return result;
    }

    public static double calculateFcfMargin(FinancialsTtm data) {
        double result = (double) data.cashFlowTtm.freeCashFlow / data.incomeStatementTtm.revenue;
        if (!Double.isFinite(result)) {
            return Double.NaN;
        }
        return result;
    }

    public static double calculateOperatingCashflowMargin(FinancialsTtm data) {
        double result = (double) data.cashFlowTtm.operatingCashFlow / data.incomeStatementTtm.revenue;
        if (!Double.isFinite(result)) {
            return Double.NaN;
        }
        return result;
    }

    public static double calculateOperatingMargin(FinancialsTtm data) {
        double result = (double) data.incomeStatementTtm.operatingIncome / data.incomeStatementTtm.revenue;
        if (!Double.isFinite(result)) {
            return Double.NaN;
        }
        return result;
    }

    public static double calculateAssetTurnover(FinancialsTtm data) {
        return (double) data.incomeStatementTtm.revenue / data.balanceSheet.totalAssets;
    }

    public static Double calculateFcfPayoutRatio(FinancialsTtm financialsTtm) {
        return (double) -financialsTtm.cashFlowTtm.dividendsPaid / financialsTtm.cashFlowTtm.freeCashFlow;
    }

    public static double calculateSloanPercent(FinancialsTtm financialsTtm) {
        return (((double) (financialsTtm.incomeStatementTtm.netIncome - financialsTtm.cashFlowTtm.operatingCashFlow - financialsTtm.cashFlowTtm.netCashUsedForInvestingActivites))
                / financialsTtm.balanceSheet.totalAssets) * 100.0;
    }

    public static double calculatePriceToSalesRatio(FinancialsTtm financial, double latestPrice) {
        double marketCap = financial.incomeStatementTtm.weightedAverageShsOut * latestPrice;
        double result = marketCap / financial.incomeStatementTtm.revenue;
        return result;
    }

    public static Double calculateInterestCoverageRatio(FinancialsTtm financialsTtm) {
        Double coverage = null;
        if (financialsTtm.incomeStatementTtm.interestExpense > 0) {
            double ebit = RoicCalculator.calculateEbit(financialsTtm);
            coverage = (ebit / financialsTtm.incomeStatementTtm.interestExpense);
        }
        return coverage;
    }

    public static double calculateDebtToEquityRatio(FinancialsTtm financial) {
        double debt = financial.balanceSheet.totalDebt;
        double equity = financial.balanceSheet.totalStockholdersEquity;
        return debt / equity;
    }

    public static double calculateTotalPayoutRatio(FinancialsTtm data) {
        double netStockRepurchased = ((double) -data.cashFlowTtm.commonStockRepurchased - data.cashFlowTtm.commonStockIssued);
        double dividendPayed = -data.cashFlowTtm.dividendsPaid;

        double totalPayed = dividendPayed + netStockRepurchased;
        double result = totalPayed / data.incomeStatementTtm.netIncome;

        if (!Double.isFinite(result)) {
            return 0.0;
        }
        return result;
    }

    public static Double calculateTotalPayoutRatioAvg(List<FinancialsTtm> financials, int years) {
        double sum = 0.0;

        int startIndex = 0;
        int endIndex = Helpers.findIndexWithOrBeforeDate(financials, LocalDate.now().minusYears(years));
        if (endIndex < 0) {
            endIndex = financials.size();
        }

        int count = 0;
        for (int i = startIndex; i <= endIndex && i < financials.size(); ++i) {
            sum += calculateTotalPayoutRatio(financials.get(i));
            ++count;
        }

        return sum / count;
    }

    public static Double calculatePayoutRatioAvg(List<FinancialsTtm> financials, int years) {
        double sum = 0.0;

        int startIndex = 0;
        int endIndex = Helpers.findIndexWithOrBeforeDate(financials, LocalDate.now().minusYears(years));
        if (endIndex < 0) {
            endIndex = financials.size();
        }

        int count = 0;
        for (int i = startIndex; i <= endIndex && i < financials.size(); ++i) {
            sum += calculatePayoutRatio(financials.get(i));
            ++count;
        }

        return sum / count;
    }

    public static Double calculateTotalPayoutRatioFcf(FinancialsTtm data) {
        double netStockRepurchased = ((double) -data.cashFlowTtm.commonStockRepurchased - data.cashFlowTtm.commonStockIssued);
        double dividendPayed = -data.cashFlowTtm.dividendsPaid;

        double totalPayed = dividendPayed + netStockRepurchased;
        double result = totalPayed / data.cashFlowTtm.freeCashFlow;

        if (!Double.isFinite(result)) {
            return 0.0;
        }
        return result;
    }

    public static double calculateTotalPayoutRatioAvgFcf(List<FinancialsTtm> financials, int years) {
        double sum = 0.0;

        int startIndex = 0;
        int endIndex = Helpers.findIndexWithOrBeforeDate(financials, LocalDate.now().minusYears(years));
        if (endIndex < 0) {
            endIndex = financials.size();
        }

        int count = 0;
        for (int i = startIndex; i <= endIndex && i < financials.size(); ++i) {
            sum += calculateTotalPayoutRatioFcf(financials.get(i));
            ++count;
        }

        return sum / count;
    }

    public static Double calculateTotalPayoutRatioAdjustedFcf(FinancialsTtm data) {
        double netStockRepurchased = ((double) -data.cashFlowTtm.commonStockRepurchased
                - data.cashFlowTtm.commonStockIssued);
        double dividendPayed = -data.cashFlowTtm.dividendsPaid;

        double totalPayed = dividendPayed + netStockRepurchased;
        double adjustedFcf = data.cashFlowTtm.freeCashFlow - data.cashFlowTtm.stockBasedCompensation;
        double result = totalPayed / adjustedFcf;

        if (!Double.isFinite(result)) {
            return 0.0;
        }
        return result;
    }

    public static double calculateTotalPayoutRatioAvgAdjustedFcf(List<FinancialsTtm> financials, int years) {
        double sum = 0.0;

        int startIndex = 0;
        int endIndex = Helpers.findIndexWithOrBeforeDate(financials, LocalDate.now().minusYears(years));
        if (endIndex < 0) {
            endIndex = financials.size();
        }

        int count = 0;
        for (int i = startIndex; i <= endIndex && i < financials.size(); ++i) {
            sum += calculateTotalPayoutRatioAdjustedFcf(financials.get(i));
            ++count;
        }

        return sum / count;
    }

    public static Double calculateTotalPayoutRatioOperatingCashFlow(FinancialsTtm data) {
        double netStockRepurchased = ((double) -data.cashFlowTtm.commonStockRepurchased
                - data.cashFlowTtm.commonStockIssued);
        double dividendPayed = -data.cashFlowTtm.dividendsPaid;

        double totalPayed = dividendPayed + netStockRepurchased;
        double operatingCashFlow = data.cashFlowTtm.operatingCashFlow;
        double result = totalPayed / operatingCashFlow;

        if (!Double.isFinite(result)) {
            return 0.0;
        }
        return result;
    }

    public static double calculateTotalPayoutRatioAvgOperatingCashFlow(List<FinancialsTtm> financials, int years) {
        double sum = 0.0;

        int startIndex = 0;
        int endIndex = Helpers.findIndexWithOrBeforeDate(financials, LocalDate.now().minusYears(years));
        if (endIndex < 0) {
            endIndex = financials.size();
        }

        int count = 0;
        for (int i = startIndex; i <= endIndex && i < financials.size(); ++i) {
            sum += calculateTotalPayoutRatioOperatingCashFlow(financials.get(i));
            ++count;
        }

        return sum / count;
    }

    public static Double calculateTotalPayoutRatioFcfe(FinancialsTtm data) {
        double netStockRepurchased = ((double) -data.cashFlowTtm.commonStockRepurchased
                - data.cashFlowTtm.commonStockIssued);
        double dividendPayed = -data.cashFlowTtm.dividendsPaid;

        double totalPayed = dividendPayed + netStockRepurchased;
        double fcfe = calculateFcfe(data);
        double result = totalPayed / fcfe;

        if (!Double.isFinite(result)) {
            return 0.0;
        }
        return result;
    }

    public static Double calculateTotalPayoutRatioFcfe(CompanyFinancials company, int index) {
        FinancialsTtm data = company.financials.get(index);
        double netStockRepurchased = ((double) -data.cashFlowTtm.commonStockRepurchased
                - data.cashFlowTtm.commonStockIssued);
        double dividendPayed = -data.cashFlowTtm.dividendsPaid;

        double totalPayed = dividendPayed + netStockRepurchased;
        double fcfe = calculateFcfe(company, index);
        double result = totalPayed / fcfe;

        if (!Double.isFinite(result)) {
            return 0.0;
        }
        return result;
    }

    public static double calculateTotalPayoutRatioAvgFcfe(List<FinancialsTtm> financials, int years) {
        double sum = 0.0;

        int startIndex = 0;
        int endIndex = Helpers.findIndexWithOrBeforeDate(financials, LocalDate.now().minusYears(years));
        if (endIndex < 0) {
            endIndex = financials.size();
        }

        int count = 0;
        for (int i = startIndex; i <= endIndex && i < financials.size(); ++i) {
            sum += calculateTotalPayoutRatioFcfe(financials.get(i));
            ++count;
        }

        return sum / count;
    }

    public static double calculateTotalPayoutRatioAvgFcfe(CompanyFinancials company, int years) {
        double sum = 0.0;

        int startIndex = 0;
        int endIndex = Helpers.findIndexWithOrBeforeDate(company.financials, LocalDate.now().minusYears(years));
        if (endIndex < 0) {
            endIndex = company.financials.size();
        }

        int count = 0;
        for (int i = startIndex; i <= endIndex && i < company.financials.size(); ++i) {
            sum += calculateTotalPayoutRatioFcfe(company, i);
            ++count;
        }

        return sum / count;
    }

    public static double calculatePriceToFcfePerShareRatio(double price, FinancialsTtm financialsTtm) {
        double fcfePerShare = calculateFcfe(financialsTtm) / financialsTtm.incomeStatementTtm.weightedAverageShsOut;
        double result = price / fcfePerShare;
        if (!Double.isFinite(result)) {
            return Double.NaN;
        }
        return result;
    }

    public static double calculatePriceToFcfePerShareRatio(double price, CompanyFinancials company, int index) {
        double fcfePerShare = calculateFcfe(company, index) / company.financials.get(index).incomeStatementTtm.weightedAverageShsOut;
        double result = price / fcfePerShare;
        if (!Double.isFinite(result)) {
            return Double.NaN;
        }
        return result;
    }

    public static double calculateFcfe(FinancialsTtm data) {
        double netIncome = data.cashFlowTtm.netIncome;
        double depreciationAndAmortization = data.cashFlowTtm.depreciationAndAmortization;
        double capitalExpenditure = data.cashFlowTtm.capitalExpenditure;
        double changeInWorkingCapital = data.cashFlowTtm.changeInWorkingCapital;
        
        // Net Borrowing: approximate from financing activities
        // Using debt repayment as proxy (negative value means repayment, so -debtRepayment = borrowing)
        // This is a simplification since we don't have explicit debt issuance data
        double netBorrowing = -data.cashFlowTtm.debtRepayment;
        
        // FCFE = Net_Income + D&A - CapEx - delta_working_capital + Net_Borrowing
        return netIncome + depreciationAndAmortization - capitalExpenditure - changeInWorkingCapital + netBorrowing;
    }

    public static double calculateFcfe(CompanyFinancials company, int index) {
        FinancialsTtm data = company.financials.get(index);
        double netIncome = data.cashFlowTtm.netIncome;
        double depreciationAndAmortization = data.cashFlowTtm.depreciationAndAmortization;
        double capitalExpenditure = data.cashFlowTtm.capitalExpenditure;
        double changeInWorkingCapital = data.cashFlowTtm.changeInWorkingCapital;
        
        // Net Borrowing = change in total debt from previous period (more accurate)
        double netBorrowing = 0.0;
        if (index + 1 < company.financials.size()) {
            double currentTotalDebt = data.balanceSheet.totalDebt;
            double previousTotalDebt = company.financials.get(index + 1).balanceSheet.totalDebt;
            netBorrowing = currentTotalDebt - previousTotalDebt;
        }
        
        // FCFE = Net_Income + D&A - CapEx - delta_working_capital + Net_Borrowing
        return netIncome + depreciationAndAmortization - capitalExpenditure - changeInWorkingCapital + netBorrowing;
    }

    public static double calculateAccrualRatio(FinancialsTtm financialsTtm) {
        return ((double) financialsTtm.incomeStatementTtm.netIncome - financialsTtm.cashFlowTtm.freeCashFlow) / (financialsTtm.balanceSheet.totalAssets);
    }

    public static double calculatePriceToFcfPerShareRatio(Double price, FinancialsTtm financialsTtm) {
        return price / ((double) financialsTtm.cashFlowTtm.freeCashFlow / financialsTtm.incomeStatementTtm.weightedAverageShsOut);
    }

    public static double calculatePriceToAdjustedFcfPerShareRatio(double price, FinancialsTtm financialsTtm) {
        return price / ((double) (financialsTtm.cashFlowTtm.freeCashFlow - financialsTtm.cashFlowTtm.stockBasedCompensation) / financialsTtm.incomeStatementTtm.weightedAverageShsOut);
    }

    public static double calculatePriceToBookRatio(double price, FinancialsTtm financialsTtm) {
        double bookValuePerShare = (double) financialsTtm.balanceSheet.totalStockholdersEquity / financialsTtm.incomeStatementTtm.weightedAverageShsOut;
        return price / bookValuePerShare;
    }

    public static double calculateResidualIncome(FinancialsTtm current, FinancialsTtm previous, double discountRate) {
        double eps = (double) current.incomeStatementTtm.netIncome / current.incomeStatementTtm.weightedAverageShsOut;
        double prevBookValuePerShare = (double) previous.balanceSheet.totalStockholdersEquity / previous.incomeStatementTtm.weightedAverageShsOut;
        return eps - (prevBookValuePerShare * discountRate);
    }

}
