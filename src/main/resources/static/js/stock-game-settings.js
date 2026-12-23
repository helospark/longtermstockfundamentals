let gameModal;
let scoreboardModal;
let scoreboardTable;


// Helper to get settings or reasonable defaults
function getGameSettings() {
    return {
        startYear: localStorage.getItem("sg_startYear") || "2014",
        endYear: localStorage.getItem("sg_endYear") || "2014",
        selection: localStorage.getItem("sg_selection") || "SP500",
        minMarketCap: localStorage.getItem("sg_minMarketCap") || "0",
        minDrawdown: localStorage.getItem("sg_minDrawdown"),
        minInvestmentScore: localStorage.getItem("sg_minInvestmentScore"),
    };
}


function openConfigModal() {
    const settings = getGameSettings();

    const formHtml = `
        <div class="modal-header">
            <h5 class="modal-title">Game Settings</h5>
            <button type="button" class="btn-close" data-bs-dismiss="modal" aria-label="Close"></button>
        </div>
        <form id="configGameForm" onsubmit="saveGameSettings(event)">
            <div class="modal-body">
                <div class="row g-3">
                    <div class="col-6">
                        <label class="form-label">Start Year</label>
                        <input type="number" class="form-control" id="modalStartYear" value="${settings.startYear}" min="2011" max="2026" required>
                    </div>
                    <div class="col-6">
                        <label class="form-label">End Year</label>
                        <input type="number" class="form-control" id="modalEndYear" value="${settings.endYear}" min="2011" max="2026" required>
                    </div>
                    <div class="col-12">
                        <label class="form-label">Universe Selection</label>
                        <select class="form-select" id="modalSelection">
                            <option value="SP500" ${settings.selection === 'SP500' ? 'selected' : ''}>S&P 500</option>
                            <option value="NASDAQ_NYSE" ${settings.selection === 'NASDAQ_NYSE' ? 'selected' : ''}>Nasdaq & NYSE</option>
                            <option value="US_HEADQUARTER" ${settings.selection === 'US_HEADQUARTER' ? 'selected' : ''}>All US headquartered Stocks</option>
                            <option value="US" ${settings.selection === 'US' ? 'selected' : ''}>All US listed Stocks</option>
                            <option value="ALL" ${settings.selection === 'ALL' ? 'selected' : ''}>All Equities</option>
                        </select>
                    </div>
                    <div class="col-6">
                        <label class="form-label">Min Market Cap ($ Billions)</label>
                        <input type="number" step="0.1" class="form-control" id="modalMinCap" value="${settings.minMarketCap}" min="0" max="10" required>
                    </div>
                    <div class="col-6">
                        <label class="form-label">Revenue growth CAGR</label>
                        <input type="number" step="1" class="form-control" id="revenueGrowth" value="${settings.revenueGrowth}" min="-10" max="30">
                    </div>
                </div>
                <div class="row g-3">
                    <div class="col-6">
                        <label class="form-label">Min drawdown %</label>
                        <input type="number" step="1" class="form-control" id="minDrawdown" value="${settings.minDrawdown}" min="0" max="100">
                    </div>
                    <div class="col-6">
                        <label class="form-label">Min investment score</label>
                        <input type="number" step="1" class="form-control" id="minInvestmentScore" value="${settings.minInvestmentScore}" min="0" max="10">
                    </div>
                </div>
            </div>
            <div class="modal-footer">
                <button type="button" class="btn btn-secondary" data-bs-dismiss="modal">Cancel</button>
                <button type="submit" class="btn btn-primary">Save & Apply</button>
            </div>
        </form>
    `;

    $("#generic-modal .modal-content").html(formHtml);
    
    gameModal = new bootstrap.Modal(document.getElementById("generic-modal"));
    gameModal.show();
}

function saveGameSettings(event) {
    event.preventDefault(); // Stop native postbacks

    const startYear = document.getElementById("modalStartYear").value;
    const endYear = document.getElementById("modalEndYear").value;
    const selection = document.getElementById("modalSelection").value;
    const minMarketCap = document.getElementById("modalMinCap").value;
    const revenueGrowth = document.getElementById("revenueGrowth").value;
    const minInvestmentScore = document.getElementById("minInvestmentScore").value;
    const minDrawdown = document.getElementById("minDrawdown").value;
    
    console.log("Saving: " + revenueGrowth);

    localStorage.setItem("sg_startYear", startYear);
    localStorage.setItem("sg_endYear", endYear);
    localStorage.setItem("sg_selection", selection);
    localStorage.setItem("sg_minMarketCap", minMarketCap);
    localStorage.setItem("sg_revenueGrowth", revenueGrowth);
    localStorage.setItem("sg_minDrawdown", minDrawdown);
    localStorage.setItem("sg_minInvestmentScore", minInvestmentScore);

    if (gameModal) {
        gameModal.hide();
    }

    updateNextButtonUrl();

    const nextBtn = document.getElementById("next-game-btn");
    if (nextBtn) {
        window.location.href = nextBtn.href;
    }
}



function showScoreboardModal() {
    const rawData = localStorage.getItem('stockGameScoreboard');
    let scores = [];
    
    if (rawData) {
        try {
            scores = JSON.parse(rawData);
        } catch (e) {
            scores = [];
        }
    }

    // 1. Calculate Statistics & Categorization Labels
    let accurateCount = 0;
    let correctCount = 0;
    let omissionCount = 0;
    let commissionCount = 0;
    let overperformerCorrectCount = 0;
    let overperformerCount = 0;
    const diffs = [];

    const processedScores = scores.map((score, index) => {
        const diff = Math.abs(score.guess - score.actual);
        if (!(score.guess < -5 && score.actual < -5)) {
          diffs.push(diff);
        }

        let label = { text: 'CORRECT', badge: 'bg-success' };

        if (score.actual >= 13 && score.guess < 10 || (score.actual > 10 && (score.actual - score.guess) > 10)) {
            label = { text: 'OMISSION', badge: 'bg-warning text-dark' };
            omissionCount++;
        } else if ((score.actual < -5 && score.guess > 5) || (score.actual < 6 && score.guess >= 13) || (score.actual < 0 && score.guess > 7)) {
            label = { text: 'COMMISSION', badge: 'bg-danger' };
            commissionCount++;
        } else if (diff <= 3) {
            label = { text: 'ACCURATE', badge: 'bg-primary' };
            accurateCount++;
        } else {
            correctCount++;
        }
        
        if (score.actual >= 13) {
            overperformerCount++;
            if (score.guess >= 13) {
                overperformerCorrectCount++;
            }
        }

        return { ...score, diff, label, originalIndex: index };
    });
    
    const highConfidence = scores.filter(score => 
        score.guess > 10 && 
        typeof score.totalReturns === 'number' && 
        !isNaN(score.totalReturns) &&
        score.originalDate
    );
    
    let portfolioCagr = 0;
    
    if (highConfidence.length > 0) {
        const now = new Date();
        let totalEndValue = 0; 
        let totalYears = 0;
    
        highConfidence.forEach(score => {
            // totalReturns is expressed as a percentage (e.g. 50 = 50% gain -> multiplier 1.5)
            const returnMultiplier = 1 + (score.totalReturns / 100);
            totalEndValue += returnMultiplier;
    
            // Holding period in years
            const startDate = new Date(score.originalDate);
            const yearsHeld = (now - startDate) / (1000 * 60 * 60 * 24 * 365.25);
            totalYears += Math.max(yearsHeld, 0.08); // Floor at ~1 month to avoid division by zero
        });
    
        const averageYears = totalYears / highConfidence.length;
        const portfolioGrowthMultiplier = totalEndValue / highConfidence.length;
    
        if (averageYears > 0) {
            portfolioCagr = (Math.pow(portfolioGrowthMultiplier, 1 / averageYears) - 1) * 100;
        }
    }
    
    const displayPortfolioCagr = highConfidence.length > 0 
        ? `${portfolioCagr.toFixed(2)}%` 
        : 'N/A';

    const totalGames = scores.length;
    const rightPercent = totalGames > 0 ? (((accurateCount + correctCount) / totalGames) * 100).toFixed(1) : 0;
    const omissionPercent = totalGames > 0 ? ((omissionCount / totalGames) * 100).toFixed(2) : "0.00";
    const commissionPercent = totalGames > 0 ? ((commissionCount / totalGames) * 100).toFixed(2) : "0.00";
    const overperformerCorrectPercent = overperformerCount > 0 ? ((overperformerCorrectCount / overperformerCount) * 100).toFixed(2) : "0.00";
    
    // Median Wrongness calculation
    diffs.sort((a, b) => a - b);
    let medianWrongness = 0;
    if (diffs.length > 0) {
        const mid = Math.floor(diffs.length / 2);
        medianWrongness = (diffs.length % 2 !== 0 ? diffs[mid] : (diffs[mid - 1] + diffs[mid]) / 2).toFixed(2);
    }

    // 2. Generate Modal HTML
    let html = `
        <div class="modal-header">
            <h5 class="modal-title">Performance Scoreboard</h5>
            <button type="button" class="btn-close" data-bs-dismiss="modal" aria-label="Close"></button>
        </div>
        <div class="modal-body">
            <div class="row text-center mb-3 g-2">
                <div class="col-6 col-md-2">
                    <div class="p-2 border rounded bg-light">
                        <small class="text-muted d-block">Right Rate</small>
                        <strong class="fs-5 text-success">${rightPercent}%</strong>
                    </div>
                </div>
                <div class="col-6 col-md-2">
                    <div class="p-2 border rounded bg-light">
                        <small class="text-muted d-block">Overperformer correct</small>
                        <strong class="fs-5 text-success">${overperformerCorrectPercent}%</strong>
                    </div>
                </div>
                <div class="col-6 col-md-2">
                    <div class="p-2 border rounded bg-light">
                        <small class="text-muted d-block">Omissions</small>
                        <strong class="fs-5 text-warning">${omissionPercent}%</strong>
                    </div>
                </div>
                <div class="col-6 col-md-2">
                    <div class="p-2 border rounded bg-light">
                        <small class="text-muted d-block">Commissions</small>
                        <strong class="fs-5 text-danger">${commissionPercent}%</strong>
                    </div>
                </div>
                <div class="col-6 col-md-2">
                    <div class="p-2 border rounded bg-light">
                        <small class="text-muted d-block">Median Error</small>
                        <strong class="fs-5">${medianWrongness}%</strong>
                    </div>
                </div>
                <div class="col-6 col-md-2">
                    <div class="p-2 border rounded bg-light">
                        <small class="text-muted d-block">Total returns</small>
                        <strong class="fs-5">${displayPortfolioCagr}</strong>
                    </div>
                </div>
            </div>

            <!-- Middle Section: Scrollable Table -->
            <div class="table-responsive">
                <table id="scoreboardTable" class="table table-striped table-hover align-middle w-100">
                    <thead>
                        <tr>
                            <th>Date</th>
                            <th>Symbol</th>
                            <th class="text-end">Guess</th>
                            <th class="text-end">Actual</th>
                            <th class="text-end">Diff</th>
                            <th class="text-center">Label</th>
                            <th class="text-center">Action</th>
                        </tr>
                    </thead>
                    <tbody>`;

    processedScores.forEach((s) => {
        const formattedDate = s.date ? s.date.split('T')[0] : '';
        html += `
            <tr>
                <td>${formattedDate}</td>
                <td class="fw-bold">${s.symbol}</td>
                <td class="text-end">${s.guess.toFixed(2)}%</td>
                <td class="text-end">${s.actual.toFixed(2)}%</td>
                <td class="text-end">${s.diff.toFixed(2)}%</td>
                <td class="text-center"><span class="badge ${s.label.badge}">${s.label.text}</span></td>
                <td class="text-center">
                    <button class="btn btn-sm btn-outline-danger delete-row-btn" data-index="${s.originalIndex}">
                        <i class="fa-solid fa-xmark"></i>
                    </button>
                </td>
            </tr>`;
    });

    html += `
                    </tbody>
                </table>
            </div>
        </div>
        <!-- Bottom Section: Actions -->
        <div class="modal-footer">
            <button type="button" class="btn btn-danger me-auto" id="clearAllScoresBtn" ${totalGames === 0 ? 'disabled' : ''}>Delete All</button>
            <button type="button" class="btn btn-secondary" data-bs-dismiss="modal">Close</button>
        </div>`;

    // 3. Inject Content & Render Modal
    // Cleanup previous instance to avoid stacked backdrops and duplicate handlers
    if (scoreboardModal) {
        scoreboardModal.hide();
        scoreboardModal.dispose();
        scoreboardModal = null;
    }
    if (scoreboardTable) {
        scoreboardTable.destroy();
        scoreboardTable = null;
    }
    // Remove previously bound namespaced handlers
    $('#very-large-generic-modal').off('shown.bs.modal.scoreboard');
    $('#scoreboardTable').off('click.scoreboard', '.delete-row-btn');
    $('#clearAllScoresBtn').off('click.scoreboard');

    $("#very-large-generic-modal .modal-content").html(html);
    scoreboardModal = new bootstrap.Modal(document.getElementById("very-large-generic-modal"));
    
    // Initialize DataTables for scrolling and ordering
    scoreboardTable = $('#scoreboardTable').DataTable({
        scrollY: '300px',
        scrollCollapse: true,
        paging: false,
        searching: false,
        info: false,
        order: [[0, 'desc']]
    });

    scoreboardModal.show();

    // Re-adjust DataTables scroll headers when modal fully animates open
    $('#very-large-generic-modal').on('shown.bs.modal.scoreboard', function () {
        scoreboardTable.columns.adjust().draw();
    });

    // 4. Handle Delete Row
    $('#scoreboardTable').on('click.scoreboard', '.delete-row-btn', function () {
        const targetIndex = $(this).data('index');
        scores.splice(targetIndex, 1);
        localStorage.setItem('stockGameScoreboard', JSON.stringify(scores));
        showScoreboardModal(); // Refresh view
    });

    // 5. Handle Delete All
    $('#clearAllScoresBtn').on('click.scoreboard', function () {
        if (confirm("Are you sure you want to delete all saved scores?")) {
            localStorage.removeItem('stockGameScoreboard');
            showScoreboardModal(); // Refresh view
        }
    });
}