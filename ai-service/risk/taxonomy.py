"""Risk categories, clause rules and scoring configuration.

Every rule describes a concrete, verifiable contractual condition. A rule only
produces a finding when its regular expression matches a sentence from the
retrieved document text, so nothing is inferred from the absence of a keyword
except the explicit "missing information" checks.
"""
from __future__ import annotations

from dataclasses import dataclass, field

CATEGORIES: dict[str, dict[str, object]] = {
    "financial": {
        "label": "Financial",
        "description": "Security deposits, guarantees, retention, payment timing and penalties with a monetary effect.",
        "weight": 0.18,
    },
    "legal": {
        "label": "Legal and Contractual",
        "description": "Liability, indemnity, termination, jurisdiction and one-sided contractual terms.",
        "weight": 0.20,
    },
    "technical": {
        "label": "Technical",
        "description": "Vague, unrealistic or incomplete technical requirements and acceptance conditions.",
        "weight": 0.12,
    },
    "compliance": {
        "label": "Compliance and Eligibility",
        "description": "Experience, certification, turnover and documentation requirements that restrict participation.",
        "weight": 0.14,
    },
    "timeline": {
        "label": "Timeline and Operational",
        "description": "Submission windows, completion periods and operational commitments.",
        "weight": 0.12,
    },
    "penalty": {
        "label": "Penalty and Liability",
        "description": "Liquidated damages, delay penalties, deductions and warranty liabilities.",
        "weight": 0.12,
    },
    "documentation": {
        "label": "Documentation",
        "description": "Missing, conflicting or ambiguous instructions and specifications.",
        "weight": 0.12,
    },
}

CATEGORY_ORDER = list(CATEGORIES.keys())

SEVERITY_LEVELS = ("critical", "high", "medium", "low", "needs_review")

# Overall classification thresholds (inclusive lower bound).
CLASSIFICATION_THRESHOLDS = (
    (81, "critical", "Critical Risk"),
    (61, "high", "High Risk"),
    (41, "medium", "Medium Risk"),
    (21, "moderate", "Moderate Risk"),
    (0, "low", "Low Risk"),
)

# Retrieval queries per category. Several focused probes beat one generic query
# because tender clauses use very different vocabulary from the question.
CATEGORY_QUERIES: dict[str, tuple[str, ...]] = {
    "financial": (
        "bid security earnest money deposit tender security bank guarantee amount",
        "performance guarantee performance bond security deposit percentage",
        "retention money deduction percentage payment terms invoice days",
        "advance payment recovery financial obligations",
    ),
    "legal": (
        "indemnity liability limitation of liability unlimited",
        "termination cancellation for convenience without cause",
        "governing law jurisdiction courts arbitration dispute resolution",
        "contractor obligations one-sided rights of the buyer variation",
    ),
    "technical": (
        "technical specifications standards compliance certification",
        "scope of work deliverables acceptance satisfaction approved plan",
        "implementation conditions integration site requirements",
    ),
    "compliance": (
        "eligibility criteria minimum years experience turnover",
        "mandatory licence registration certification documents",
        "bidder qualification requirements local presence",
    ),
    "timeline": (
        "submission deadline clarification date timeline days",
        "project completion period calendar days delivery schedule milestones",
        "service level agreement response time uptime",
    ),
    "penalty": (
        "liquidated damages penalty per week per day late delivery",
        "performance deductions contractual fines defect liability",
        "warranty period months defects",
    ),
    "documentation": (
        "submission requirements annex documents sealed envelopes",
        "conflicting requirements ambiguity sole discretion satisfaction",
        "schedule of quantities bill of materials specifications annexure",
    ),
}

# Extra probes used only to establish whether a topic exists at all. A topic with
# no hits in the analysed text becomes a "missing information" item, never a risk.
MISSING_INFORMATION_TOPICS: dict[str, dict[str, object]] = {
    "termination": {
        "category": "legal",
        "title": "Termination conditions not found",
        "keywords": ("terminat", "cancellation", "cancel the contract"),
        "suggestion": "Ask the buyer to state termination rights, notice periods and compensation on termination.",
    },
    "dispute_resolution": {
        "category": "legal",
        "title": "Dispute resolution mechanism not found",
        "keywords": ("dispute", "arbitrat", "mediation", "conciliation"),
        "suggestion": "Request the dispute resolution clause, seat of arbitration and applicable rules.",
    },
    "liability_cap": {
        "category": "legal",
        "title": "Limitation of liability not stated",
        "keywords": ("limitation of liability", "liability shall be limited", "aggregate liability", "liability cap"),
        "suggestion": "Confirm whether liability is capped and whether indirect or consequential loss is excluded.",
    },
    "performance_security": {
        "category": "financial",
        "title": "Performance security not specified",
        "keywords": ("performance guarantee", "performance bond", "performance security", "performance bank guarantee"),
        "suggestion": "Clarify whether a performance security is required, its percentage, form and validity period.",
    },
    "payment_milestones": {
        "category": "financial",
        "title": "Payment milestones not specified",
        "keywords": ("milestone", "payment schedule", "stage payment", "progress payment"),
        "suggestion": "Request a payment schedule tied to verifiable milestones and acceptance events.",
    },
    "delivery_schedule": {
        "category": "timeline",
        "title": "Delivery or commencement schedule not specified",
        "keywords": ("delivery schedule", "commencement date", "mobilisation", "mobilization", "delivery period"),
        "suggestion": "Ask for the contract commencement date, delivery schedule and acceptance milestones.",
    },
    "indemnity": {
        "category": "legal",
        "title": "Indemnity obligations not found",
        "keywords": ("indemnif", "indemnity", "hold harmless"),
        "suggestion": "Confirm the scope of indemnities and whether they are mutual and capped.",
    },
}


@dataclass(frozen=True)
class Rule:
    key: str
    category: str
    title: str
    description: str
    base_score: int
    why: str
    impact: str
    mitigation: str
    patterns: tuple[str, ...]
    require_any: tuple[str, ...] = ()
    min_number: float | None = None
    max_number: float | None = None
    number_unit: str = ""
    confidence: float = 0.62
    evidence_limit: int = 1
    tags: tuple[str, ...] = field(default_factory=tuple)


# Patterns are compiled case-insensitively. Sentence-level matching keeps the
# evidence quotable and short enough for a report.
RULES: tuple[Rule, ...] = (
    # ---- Financial --------------------------------------------------------
    Rule(
        key="bid_security",
        category="financial",
        title="Bid security required",
        description=(
            "The tender requires a bid security before submission, which ties up capital and "
            "creates forfeiture exposure for non-compliant bids."
        ),
        base_score=48,
        why=(
            "Bid security is forfeited when a bid is withdrawn or a bidder fails to sign the contract, "
            "and it must be arranged before the submission deadline."
        ),
        impact="Cash flow commitment and risk of forfeiture if the bid is withdrawn or documentation slips.",
        mitigation=(
            "Confirm the accepted security instruments and validity period, and arrange the guarantee "
            "early with a bank that can issue it in the required form."
        ),
        patterns=(
            r"\bbid\s+security\b",
            r"\b(?:earnest\s+money|emd)\b",
            r"\btender\s+security\b",
        ),
    ),
    Rule(
        key="bid_security_bank_guarantee",
        category="financial",
        title="Bid security must be a bank guarantee",
        description=(
            "The security must be issued as a bank guarantee rather than a deposit, deposit receipt or "
            "insurance bond, which narrows the instruments a bidder can use."
        ),
        base_score=53,
        why=(
            "Bank guarantees require credit lines, take time to issue and may be called on demand, so the "
            "form of security changes both cost and risk."
        ),
        impact="Extra banking cost and possible disqualification if the guarantee cannot be issued in time.",
        mitigation=(
            "Confirm the exact guarantee wording with the buyer and start the bank's issuance process before "
            "the deadline; check whether an insurance bond is acceptable."
        ),
        patterns=(
            r"(?:bid|tender|performance)\s+security[^.]{0,120}\bbank\s+guarantee\b",
            r"\bbank\s+guarantee\b[^.]{0,80}\b(?:bid|tender)\s+security\b",
        ),
        confidence=0.7,
    ),
    Rule(
        key="retention",
        category="financial",
        title="Retention deducted from payments",
        description=(
            "A percentage of each payment is retained until acceptance or the end of the defect liability "
            "period, delaying cash collection."
        ),
        base_score=52,
        why=(
            "Retention reduces working capital for the whole delivery period and is only released after "
            "acceptance, which the buyer controls."
        ),
        impact="Extended cash-flow gap and exposure if acceptance is delayed.",
        mitigation=(
            "Clarify the release conditions and timing, whether retention can be replaced by a guarantee, "
            "and model the financing cost in the price."
        ),
        patterns=(r"\bretention\b",),
        confidence=0.68,
    ),
    Rule(
        key="payment_delay",
        category="financial",
        title="Long payment period",
        description=(
            "The contract allows an extended period between a valid invoice and payment, so the bidder "
            "finances the works for longer than usual."
        ),
        base_score=54,
        why=(
            "Payment periods beyond the common 30-day standard shift financing cost to the supplier and "
            "increase exposure if the buyer pays late."
        ),
        impact="Working-capital pressure and higher financing costs across the contract.",
        mitigation=(
            "Model the financing cost, seek shorter payment terms or an advance payment, and confirm whether "
            "late-payment interest applies."
        ),
        patterns=(
            r"payment[^.]{0,80}\bwithin\s+(\d{1,3})\s*(?:calendar\s+)?days\b",
            r"\bwithin\s+(\d{1,3})\s*(?:calendar\s+)?days\b[^.]{0,40}\bpayment\b",
        ),
        min_number=45,
        number_unit="days",
        confidence=0.72,
    ),
    Rule(
        key="advance_payment_guarantee",
        category="financial",
        title="Advance payment tied to a guarantee",
        description=(
            "An advance payment is offered but is conditional on a guarantee or recovery mechanism, adding "
            "a financial instrument and reconciliation obligation."
        ),
        base_score=46,
        why="Advance payments usually require a matching guarantee and are recovered from later invoices.",
        impact="Additional guarantee cost and reduced flexibility in early invoicing.",
        mitigation="Confirm the guarantee percentage, validity and recovery schedule before pricing.",
        patterns=(
            r"advance\s+payment[^.]{0,140}\b(?:guarantee|bond|recover)",
            r"\b(?:guarantee|bond)\b[^.]{0,80}\badvance\s+payment\b",
        ),
        confidence=0.6,
    ),
    # ---- Legal and contractual -------------------------------------------
    Rule(
        key="unlimited_liability",
        category="legal",
        title="Unlimited liability exposure",
        description=(
            "The contract makes the supplier liable without a financial cap or expressly includes indirect "
            "and consequential losses."
        ),
        base_score=86,
        why=(
            "Uncapped liability can exceed the contract value many times over and is usually uninsurable "
            "without a specific policy."
        ),
        impact="Potentially unbounded financial exposure that can threaten the company's solvency.",
        mitigation=(
            "Negotiate an aggregate liability cap tied to the contract value, exclude consequential loss and "
            "align insurance cover before signing."
        ),
        patterns=(
            r"\bunlimited\s+liabilit",
            r"\bliabilit[^.]{0,80}\b(?:without\s+(?:any\s+)?(?:limit|limitation|cap)|no\s+limit)\b",
            r"\bincluding\s+(?:indirect|consequential)\s+(?:and\s+consequential\s+)?(?:loss|damages)\b[^.]{0,60}\bwithout\s+limit",
        ),
        confidence=0.75,
    ),
    Rule(
        key="broad_indemnity",
        category="legal",
        title="Broad indemnity obligation",
        description=(
            "The supplier must indemnify the buyer against a wide range of claims, often including the "
            "buyer's own acts or omissions."
        ),
        base_score=71,
        why=(
            "A broad indemnity transfers third-party and buyer-side risk to the supplier and can be triggered "
            "long after delivery."
        ),
        impact="Unbudgeted defence costs and settlement exposure.",
        mitigation=(
            "Limit the indemnity to claims caused by the supplier's negligence, cap it, and require prompt "
            "notice and control of the defence."
        ),
        patterns=(r"\bindemnif", r"\bhold\s+harmless\b"),
        confidence=0.68,
    ),
    Rule(
        key="termination_for_convenience",
        category="legal",
        title="Termination at the buyer's convenience",
        description=(
            "The buyer may terminate the contract without cause, and the clause does not guarantee "
            "compensation for committed costs or lost profit."
        ),
        base_score=74,
        why=(
            "Termination without cause leaves committed subcontracts, materials and mobilisation costs "
            "unrecovered unless the clause explicitly provides for them."
        ),
        impact="Stranded costs and lost revenue after mobilisation.",
        mitigation=(
            "Negotiate compensation for documented costs and reasonable demobilisation, and stage expenditure "
            "so exposure is limited early in the contract."
        ),
        patterns=(
            r"terminat[^.]{0,120}\b(?:for\s+convenience|without\s+cause|at\s+any\s+time)\b",
            r"\b(?:for\s+convenience|without\s+cause)\b[^.]{0,80}\bterminat",
        ),
        confidence=0.65,
    ),
    Rule(
        key="buyer_jurisdiction",
        category="legal",
        title="Disputes governed by the buyer's jurisdiction",
        description=(
            "The contract is governed by the buyer's local law and courts, which may be unfamiliar and "
            "expensive for the bidder."
        ),
        base_score=56,
        why=(
            "Litigating in the buyer's courts increases cost and uncertainty, and local law may limit the "
            "remedies available to the supplier."
        ),
        impact="Higher dispute cost and weaker negotiating position.",
        mitigation=(
            "Request neutral arbitration or a mutually agreed seat, and obtain local counsel advice before "
            "signing."
        ),
        patterns=(
            r"\bgoverned\s+by\s+the\s+laws?\s+of\b",
            r"\bexclusive\s+jurisdiction\s+of\b",
            r"\bcourts?\s+(?:of|in)\s+the\s+buyer",
        ),
        confidence=0.64,
    ),
    Rule(
        key="unilateral_variation",
        category="legal",
        title="Unilateral scope variation",
        description=(
            "The buyer may vary the scope, schedule or specifications without a corresponding adjustment to "
            "price or time."
        ),
        base_score=69,
        why="Scope changes without a price and time mechanism transfer cost and delay risk to the supplier.",
        impact="Unpriced additional work and schedule slippage.",
        mitigation=(
            "Require a written variation order with priced rates and time relief before performing changed work."
        ),
        patterns=(
            r"\b(?:variation|change|modification|vary)\b[^.]{0,120}\b(?:without\s+(?:any\s+)?(?:adjustment|change)\s+(?:to\s+)?(?:the\s+)?(?:price|contract\s+price))\b",
            r"\bright\s+to\s+(?:vary|modify|change)\b[^.]{0,100}\b(?:scope|works|specification)",
        ),
        confidence=0.62,
    ),
    Rule(
        key="one_sided_discretion",
        category="legal",
        title="Buyer discretion without objective criteria",
        description=(
            "A contractual outcome depends on the buyer's sole discretion or satisfaction, with no objective "
            "standard or review mechanism."
        ),
        base_score=58,
        why=(
            "Subjective acceptance or discretion gives the buyer unilateral control over acceptance, payment "
            "or termination."
        ),
        impact="Unpredictable acceptance and payment outcomes.",
        mitigation="Ask for objective acceptance criteria, deemed-approval periods and a documented review route.",
        patterns=(
            r"\bs[o]?le\s+discretion\b",
            r"\bto\s+the\s+satisfaction\s+of\s+the\s+(?:buyer|employer|client|purchaser)\b",
            r"\bas\s+(?:directed|determined)\s+by\s+the\s+(?:buyer|employer|client)\b",
        ),
        confidence=0.6,
    ),
    # ---- Technical --------------------------------------------------------
    Rule(
        key="vague_scope",
        category="technical",
        title="Scope described in open-ended terms",
        description=(
            "The scope is described with broad phrases such as a complete solution or work as required, "
            "without a measurable definition of deliverables."
        ),
        base_score=52,
        why=(
            "Open-ended scope language makes the deliverable boundary unclear, so additional work can be "
            "demanded at no extra cost."
        ),
        impact="Scope creep and unpriced effort.",
        mitigation=(
            "Convert the scope into a numbered deliverable list with quantities and acceptance criteria, and "
            "clarify that anything outside it is a variation."
        ),
        patterns=(
            r"\bcomplete\s+solution\b",
            r"\ball\s+necessary\s+(?:works|services|equipment)\b",
            r"\bas\s+required\s+by\s+the\s+(?:buyer|employer)\b",
            r"\b(?:works|services)\s+as\s+(?:directed|instructed)\b",
        ),
        confidence=0.6,
    ),
    Rule(
        key="mandatory_standard",
        category="technical",
        title="Mandatory technical standards",
        description=(
            "Equipment or work must comply with named international or national standards, which may require "
            "certified products and testing evidence."
        ),
        base_score=45,
        why=(
            "Certified compliance adds cost and lead time, and non-certified equivalents are rejected "
            "regardless of performance."
        ),
        impact="Higher material cost and possible supply lead-time risk.",
        mitigation=(
            "Confirm which certifications are accepted, verify supplier certificates before bidding, and "
            "price the testing and documentation effort."
        ),
        patterns=(
            r"\b(?:must|shall)\s+comply\s+with\b[^.]{0,100}\b(?:IEC|ISO|IEEE|EN|BS|ASTM)\b",
            r"\b(?:IEC|ISO|IEEE|EN|BS|ASTM)\s*\d{3,5}\b[^.]{0,80}\b(?:compliance|certif)",
        ),
        confidence=0.66,
    ),
    Rule(
        key="acceptance_by_buyer",
        category="technical",
        title="Acceptance depends on buyer approval",
        description=(
            "Commissioning or acceptance requires the buyer's approval after unspecified tests, which can "
            "delay payment and retention release."
        ),
        base_score=50,
        why="Unspecified acceptance tests let the buyer defer acceptance, and with it payment and retention release.",
        impact="Payment and retention timing moves outside the supplier's control.",
        mitigation="Agree the acceptance test plan, pass criteria and a deemed-acceptance period in writing.",
        patterns=(
            r"\b(?:acceptance|commissioning)\b[^.]{0,120}\b(?:subject\s+to|upon)\s+(?:the\s+)?(?:buyer|employer|client)(?:'s)?\s+(?:approval|acceptance)",
            r"\b(?:final\s+)?acceptance\s+(?:test|certificate)\b",
        ),
        confidence=0.55,
    ),
    # ---- Compliance and eligibility --------------------------------------
    Rule(
        key="experience_requirement",
        category="compliance",
        title="Minimum experience requirement",
        description=(
            "Bidders must demonstrate a minimum number of years of relevant experience, which can exclude "
            "newer or adjacent suppliers."
        ),
        base_score=48,
        why=(
            "A high experience threshold restricts the bidder pool, and evidence must usually be shown with "
            "completed contract references."
        ),
        impact="Possible ineligibility without verifiable reference contracts.",
        mitigation=(
            "Collect reference letters and completion certificates early, and check whether consortium or "
            "subcontractor experience counts."
        ),
        patterns=(
            r"\b(?:minimum|at\s+least)\s+(?:of\s+)?(\d{1,2})\s+years?\s+(?:of\s+)?experience\b",
            r"\b(\d{1,2})\s+years?\s+(?:of\s+)?(?:relevant\s+|proven\s+)?experience\b",
        ),
        min_number=5,
        number_unit="years",
        confidence=0.72,
    ),
    Rule(
        key="mandatory_licence",
        category="compliance",
        title="Mandatory licence or registration",
        description=(
            "The bidder must hold a specific licence or registration, and the document must be submitted with "
            "the bid."
        ),
        base_score=50,
        why=(
            "Missing or differently named licences are a common cause of non-responsive bids, and obtaining one "
            "can take weeks."
        ),
        impact="Bid rejection if the licence is missing or not in the required form.",
        mitigation=(
            "Verify the exact licence name and issuing authority, confirm validity dates, and attach a certified copy."
        ),
        patterns=(
            r"\b(?:must|shall)\s+(?:provide|hold|possess)\s+(?:a\s+)?(?:valid\s+)?[^.]{0,60}\blicen[cs]e\b",
            r"\b(?:registered|registration)\s+with\s+the\b[^.]{0,80}\b(?:authority|board|council|commission)\b",
        ),
        confidence=0.66,
    ),
    Rule(
        key="turnover_requirement",
        category="compliance",
        title="Annual turnover threshold",
        description=(
            "A minimum annual turnover is required, which may be disproportionate to the contract value and "
            "exclude otherwise capable bidders."
        ),
        base_score=54,
        why="Turnover thresholds are a financial capacity test that cannot be met by technical strength alone.",
        impact="Ineligibility unless audited accounts demonstrate the threshold.",
        mitigation=(
            "Confirm the measurement period and currency, and check whether group or parent company turnover is accepted."
        ),
        patterns=(
            r"\b(?:annual\s+)?turnover\b[^.]{0,100}\b(?:of\s+)?(?:at\s+least|minimum|not\s+less\s+than)\b",
            r"\b(?:at\s+least|minimum)\b[^.]{0,60}\b(?:annual\s+)?turnover\b",
        ),
        confidence=0.66,
    ),
    Rule(
        key="technical_score_threshold",
        category="compliance",
        title="Minimum technical score required",
        description=(
            "Bids must reach a minimum technical score before financial proposals are considered, so a strong "
            "price cannot compensate for a weaker technical submission."
        ),
        base_score=47,
        why="A high technical pass mark makes the technical proposal a gate rather than a weighting.",
        impact="Disqualification despite a competitive price.",
        mitigation="Map the evaluation criteria, confirm the scoring weights, and address every mandatory item explicitly.",
        patterns=(
            r"\bmust\s+score\s+at\s+least\s+(\d{1,3})\s+points?\b",
            r"\bminimum\s+(?:technical\s+)?(?:score|points?)\s+of\s+(\d{1,3})\b",
        ),
        min_number=60,
        number_unit="points",
        confidence=0.7,
    ),
    # ---- Timeline and operational ----------------------------------------
    Rule(
        key="short_submission_window",
        category="timeline",
        title="Short submission window",
        description=(
            "The time between the tender being issued and the submission deadline is short for the amount of "
            "documentation required."
        ),
        base_score=64,
        why=(
            "A compressed bid period increases the risk of missing mandatory documents, guarantees or pricing "
            "reviews."
        ),
        impact="Higher chance of a non-compliant bid and rushed pricing.",
        mitigation=(
            "Start the guarantee and reference-letter requests immediately, and ask the buyer for an extension "
            "in writing."
        ),
        patterns=(
            r"\bwithin\s+(\d{1,3})\s*(?:calendar\s+)?days\s+(?:from|of)\s+(?:the\s+)?(?:issue|issuance|publication)\b",
            r"\bsubmission\s+deadline\b",
        ),
        confidence=0.55,
    ),
    Rule(
        key="short_completion_period",
        category="timeline",
        title="Compressed completion period",
        description=(
            "The whole scope must be completed within a short fixed period, leaving little room for approvals, "
            "procurement or weather delays."
        ),
        base_score=58,
        why="Aggressive completion periods make delay penalties and cost overruns more likely.",
        impact="Schedule pressure, overtime cost and liquidated damages exposure.",
        mitigation=(
            "Validate the schedule against procurement lead times and negotiate milestone-based completion or "
            "extension rights."
        ),
        patterns=(
            r"\b(?:completed?|completion|delivery)\b[^.]{0,60}\bwithin\s+(\d{1,3})\s*(?:calendar\s+)?days\b",
            r"\bwithin\s+(\d{1,3})\s*(?:calendar\s+)?days\b[^.]{0,40}\b(?:completion|complete|delivery)\b",
        ),
        min_number=0,
        max_number=90,
        number_unit="days",
        confidence=0.7,
    ),
    Rule(
        key="service_level_commitment",
        category="timeline",
        title="Service-level commitment",
        description=(
            "The contract imposes response or availability commitments, usually backed by service credits or "
            "termination rights."
        ),
        base_score=53,
        why="Service levels create recurring operational obligations after delivery and are measured against the supplier.",
        impact="Service credits, penalty deductions and operational staffing cost.",
        mitigation=(
            "Confirm measurement method, exclusions and credit caps, and align support staffing with the committed hours."
        ),
        patterns=(
            r"\bservice\s+level\s+agreement\b",
            r"\b(?:response|resolution)\s+time\b[^.]{0,60}\b(?:hours?|minutes?)\b",
            r"\buptime\b|\bavailability\s+of\s+\d{1,3}(?:\.\d+)?\s*%",
        ),
        confidence=0.6,
    ),
    # ---- Penalty and liability -------------------------------------------
    Rule(
        key="liquidated_damages",
        category="penalty",
        title="Liquidated damages for delay",
        description=(
            "Late delivery attracts liquidated damages, often expressed as a percentage per week or per day, "
            "and the clause may not state a cap."
        ),
        base_score=60,
        why=(
            "Liquidated damages accrue automatically on delay and can consume the contract margin, especially "
            "when no overall cap applies."
        ),
        impact="Direct margin erosion and possible termination for accumulated damages.",
        mitigation=(
            "Negotiate a cap, exclude delays caused by the buyer, and align the delivery schedule with realistic "
            "lead times."
        ),
        patterns=(
            r"\bliquidated\s+damages?\b",
            r"\b(?:penalty|damages)\b[^.]{0,60}\bper\s+(?:week|day|calendar\s+day)\b",
        ),
        confidence=0.7,
    ),
    Rule(
        key="delay_penalty",
        category="penalty",
        title="Delay penalty per period",
        description=(
            "A penalty accrues for each period of delay, which can compound quickly on a long programme."
        ),
        base_score=57,
        why="Per-period penalties compound and are usually deducted from invoices without a separate claim process.",
        impact="Recurring deductions from payments.",
        mitigation="Confirm the cap, the trigger event and whether extensions of time stop the accrual.",
        patterns=(
            r"\bdelay\s+penalt",
            r"\bpenalt(?:y|ies)\b[^.]{0,80}\b(?:late|delay|overdue)\b",
        ),
        confidence=0.64,
    ),
    Rule(
        key="warranty_long",
        category="penalty",
        title="Extended warranty obligation",
        description=(
            "The warranty period extends beyond a typical twelve-month defects period, keeping repair and "
            "replacement obligations open for longer."
        ),
        base_score=46,
        why="A long warranty ties up resources and creates liability for failures years after acceptance.",
        impact="Extended support cost and contingent repair liability.",
        mitigation=(
            "Confirm start and end triggers, exclusions for wear and misuse, and back-to-back supplier warranties."
        ),
        patterns=(
            r"\bwarranty\b[^.]{0,80}\b(\d{1,2})\s*months?\b",
            r"\b(\d{1,2})\s*months?\s+warranty\b",
        ),
        min_number=18,
        number_unit="months",
        confidence=0.7,
    ),
    Rule(
        key="defect_liability",
        category="penalty",
        title="Defect liability period",
        description=(
            "A defect liability period runs after commissioning, during which the contractor must rectify "
            "defects at its own cost."
        ),
        base_score=34,
        why="Defect rectification during the liability period is unpriced work and can require site mobilisation.",
        impact="Unpriced rectification cost during the liability period.",
        mitigation="Define defect versus wear-and-tear, response times and the cost of repeat visits.",
        patterns=(r"\bdefect(?:s)?\s+liabilit", r"\bdefects?\s+liability\s+period\b"),
        confidence=0.66,
    ),
    # ---- Documentation ---------------------------------------------------
    Rule(
        key="sealed_envelope_submission",
        category="documentation",
        title="Formal sealed-envelope submission",
        description=(
            "Technical and financial proposals must be submitted separately in sealed envelopes, so a single "
            "packaging mistake can make the bid non-responsive."
        ),
        base_score=36,
        why="Formal submission rules are strictly applied and failure is usually not curable after the deadline.",
        impact="Bid rejection for a procedural packaging error.",
        mitigation="Follow the packaging and labelling instructions exactly and use a checklist before submission.",
        patterns=(
            r"\bseparate\s+sealed\s+envelopes?\b",
            r"\bsealed\s+(?:envelope|package)s?\b",
        ),
        confidence=0.6,
    ),
    Rule(
        key="mandatory_annex",
        category="documentation",
        title="Mandatory annex documents",
        description=(
            "Specific documents must be attached as numbered annexes, and a missing attachment can make the "
            "whole bid non-compliant."
        ),
        base_score=40,
        why="Annex requirements are binary compliance checks, not scored criteria.",
        impact="Disqualification for a missing administrative document.",
        mitigation="Build an annex checklist from the submission clause and verify every attachment before submission.",
        patterns=(
            r"\b(?:attached|submitted)\s+as\s+annex\b",
            r"\b(?:certificate\s+of\s+incorporation|power\s+of\s+attorney|tax\s+clearance)\b[^.]{0,80}\b(?:shall|must)\b",
        ),
        confidence=0.62,
    ),
    Rule(
        key="ambiguous_instruction",
        category="documentation",
        title="Ambiguous submission instruction",
        description=(
            "The document uses open-ended wording for a submission or evaluation step, leaving the required "
            "format or evidence unclear."
        ),
        base_score=42,
        why="Ambiguous instructions cannot be clarified after the deadline and are interpreted by the buyer.",
        impact="Inconsistent bid format and avoidable clarification risk.",
        mitigation="Submit a clarification request before the stated clarification deadline and document the answer.",
        patterns=(
            r"\bor\s+equivalent\b",
            r"\bif\s+(?:required|necessary|deemed\s+necessary)\b",
            r"\b(?:any\s+other|such\s+other)\s+documents?\b",
        ),
        confidence=0.5,
    ),
)
