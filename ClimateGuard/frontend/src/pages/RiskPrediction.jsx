import { useEffect, useState } from "react";

import {
    Activity,
    Droplets,
    Thermometer,
    Waves,
    MapPin,
    RefreshCw,
    ShieldCheck
} from "lucide-react";

import LocationMap from "../components/LocationMap";
import { useLocationContext } from "../context/LocationContext";
import { getCurrentRisk } from "../services/riskApi";


// ======================================================
// RISK PREDICTION PAGE
// ======================================================

export default function RiskPrediction() {

    // --------------------------------------------------
    // STATE
    // --------------------------------------------------

    const { location: place } = useLocationContext();
    const location = place.name;

    const [risk, setRisk] = useState(null);

    const [loading, setLoading] =
        useState(true);

    const [error, setError] =
        useState("");




    // ==================================================
    // LOAD RISK
    // ==================================================

    const [revision, setRevision] = useState(0);

    function loadRisk() {
        setLoading(true);
        setError("");

        setRevision(value => value + 1);
    }

    useEffect(() => {
        const controller = new AbortController();
        getCurrentRisk(location, controller.signal, place)
            .then(data => {
                if (!controller.signal.aborted) setRisk(data);
            })
            .catch(error => {
                if (controller.signal.aborted) return;
                setRisk(null);
                setError(error.message || "Unable to load risk prediction.");
            })
            .finally(() => {
                if (!controller.signal.aborted) setLoading(false);
            });
        return () => controller.abort();
    }, [location, place, revision]);

    // VALUES
    // ==================================================

    const riskScore =
        Number(
            risk?.riskScore ?? 0
        );

    const floodProbability =
        Number(
            risk?.floodProbability ?? 0
        );

    const waterloggingProbability =
        Number(
            risk?.waterloggingProbability ?? 0
        );

    const heatRisk =
        Number(
            risk?.heatRisk ?? 0
        );


    // ==================================================
    // RISK LEVEL
    // ==================================================

    const getRiskLevel = (score) => {

        if (score >= 75) {
            return "Critical";
        }

        if (score >= 50) {
            return "High";
        }

        if (score >= 30) {
            return "Moderate";
        }

        return "Low";
    };


    const riskLevel =
        risk?.riskLevel ||
        getRiskLevel(riskScore);


    // ==================================================
    // RISK DESCRIPTION
    // ==================================================

    const getRiskDescription = () => {

        if (riskLevel === "Critical") {

            return "Severe climate conditions detected. Avoid unnecessary travel.";

        }

        if (riskLevel === "High") {

            return "High climate risk detected. Exercise extreme caution while travelling.";

        }

        if (riskLevel === "Moderate") {

            return "Moderate climate risk detected. Consider local conditions before travelling.";

        }

        return "Current climate conditions indicate a low overall risk level.";
    };


    // ==================================================
    // RECOMMENDATION
    // ==================================================

    const getRecommendation = () => {

        if (risk?.summary) {

            return risk.summary;

        }

        if (riskLevel === "Critical") {

            return "Avoid unnecessary travel and follow local emergency advisories.";

        }

        if (riskLevel === "High") {

            return "Avoid high-risk areas and consider safer travel routes.";

        }

        if (riskLevel === "Moderate") {

            return "Stay alert to changing weather conditions and plan your journey carefully.";

        }

        return "Current conditions show relatively low risk. Normal travel precautions are recommended.";
    };


    // ==================================================
    // LOADING
    // ==================================================

    if (loading && !risk) {

        return (

            <div
                style={{
                    minHeight: "100%",
                    padding: "42px 28px",
                    color: "#ffffff",
                    background: "#06101f"
                }}
            >

                <div
                    style={{
                        minHeight: "400px",
                        display: "flex",
                        alignItems: "center",
                        justifyContent: "center",
                        flexDirection: "column",
                        gap: "16px"
                    }}
                >

                    <RefreshCw
                        size={30}
                        className="spin"
                    />

                    <p>
                        Loading climate risk...
                    </p>

                </div>

            </div>
        );
    }


    // ==================================================
    // MAIN UI
    // ==================================================

    return (

        <div
            style={{
                minHeight: "100%",
                padding: "42px 28px",
                color: "#ffffff",
                background: "#06101f"
            }}
        >

            {/* ==================================================
                HEADER
            ================================================== */}

            <div
                style={{
                    display: "flex",
                    justifyContent: "space-between",
                    alignItems: "flex-end",
                    gap: "20px",
                    marginBottom: "22px",
                    flexWrap: "wrap"
                }}
            >

                <div>

                    <div
                        style={{
                            color: "#18e879",
                            fontSize: "11px",
                            fontWeight: "700",
                            letterSpacing: "1px",
                            marginBottom: "5px"
                        }}
                    >
                        DEVELOPMENT ESTIMATE
                    </div>

                    <h1
                        style={{
                            margin: 0,
                            fontSize: "25px",
                            fontWeight: "700"
                        }}
                    >
                        Risk Prediction
                    </h1>

                    <p
                        style={{
                            margin: "7px 0 0",
                            color: "#91a5c3",
                            fontSize: "13px"
                        }}
                    >
                        Illustrative risk estimate for{" "}
                        <strong>
                            {risk?.displayName ||
                                location}
                        </strong>
                    </p>

                </div>


                {/* REFRESH */}

                <button
                    onClick={() =>
                        loadRisk(location)
                    }
                    disabled={loading}
                    style={{
                        display: "flex",
                        alignItems: "center",
                        gap: "8px",
                        padding: "10px 15px",
                        borderRadius: "6px",
                        border: "1px solid #29466b",
                        background: "#12233b",
                        color: "#ffffff",
                        cursor: loading
                            ? "wait"
                            : "pointer",
                        fontSize: "13px"
                    }}
                >

                    <RefreshCw
                        size={15}
                        className={
                            loading
                                ? "spin"
                                : ""
                        }
                    />

                    {loading
                        ? "Refreshing..."
                        : "Refresh"}

                </button>

            </div>


            <LocationMap toolbar />

            {/* ==================================================
                ERROR
            ================================================== */}

            {error && (

                <div
                    style={{
                        background: "#241725",
                        border:
                            "1px solid #63354e",
                        borderRadius: "8px",
                        padding: "13px 16px",
                        marginBottom: "18px",
                        color: "#ffb4c7",
                        fontSize: "13px"
                    }}
                >

                    {error}

                </div>

            )}


            {/* ==================================================
                OVERALL RISK
            ================================================== */}

            <div
                style={{
                    background: "#12233b",
                    border:
                        "1px solid #29415f",
                    borderRadius: "10px",
                    padding: "20px",
                    marginBottom: "12px"
                }}
            >

                <div
                    style={{
                        display: "flex",
                        justifyContent:
                            "space-between",
                        alignItems: "center"
                    }}
                >

                    <div>

                        <div
                            style={{
                                color: "#18e879",
                                fontSize: "10px",
                                fontWeight: "700",
                                letterSpacing: "1px",
                                marginBottom: "5px"
                            }}
                        >
                            CURRENT RISK
                        </div>

                        <h2
                            style={{
                                margin: 0,
                                fontSize: "18px"
                            }}
                        >
                            Overall Climate Risk
                        </h2>

                    </div>

                    <Activity
                        size={22}
                    />

                </div>


                <div
                    style={{
                        display: "flex",
                        alignItems: "center",
                        gap: "30px",
                        marginTop: "20px",
                        flexWrap: "wrap"
                    }}
                >

                    {/* SCORE */}

                    <div
                        style={{
                            width: "105px",
                            height: "105px",
                            border:
                                "7px solid #f1f5fa",
                            borderRadius: "50%",
                            display: "flex",
                            alignItems: "center",
                            justifyContent:
                                "center",
                            flexDirection:
                                "column",
                            flexShrink: 0
                        }}
                    >

                        <strong
                            style={{
                                fontSize: "27px"
                            }}
                        >
                            {riskScore}
                        </strong>

                        <span
                            style={{
                                fontSize: "11px"
                            }}
                        >
                            / 100
                        </span>

                    </div>


                    {/* RISK INFO */}

                    <div>

                        <div
                            style={{
                                color: "#18e879",
                                fontSize: "10px",
                                fontWeight: "700",
                                letterSpacing: "1px",
                                marginBottom: "7px"
                            }}
                        >
                            RISK LEVEL
                        </div>

                        <div
                            style={{
                                fontSize: "18px",
                                fontWeight: "700",
                                marginBottom: "7px"
                            }}
                        >
                            {riskLevel.toUpperCase()}
                        </div>

                        <p
                            style={{
                                margin: 0,
                                color: "#9db0cc",
                                fontSize: "13px"
                            }}
                        >
                            {getRiskDescription()}
                        </p>

                    </div>

                </div>

            </div>


            {/* ==================================================
                RISK CARDS
            ================================================== */}

            <div
                style={{
                    display: "grid",
                    gridTemplateColumns:
                        "repeat(2, minmax(0, 1fr))",
                    gap: "12px"
                }}
                className="risk-grid"
            >

                <RiskCard
                    label="FLOOD RISK"
                    title="Flood Probability"
                    value={
                        floodProbability
                    }
                    icon={
                        <Waves
                            size={21}
                        />
                    }
                    iconColor="#5c9cff"
                />


                <RiskCard
                    label="WATERLOGGING"
                    title="Waterlogging Probability"
                    value={
                        waterloggingProbability
                    }
                    icon={
                        <Droplets
                            size={21}
                        />
                    }
                    iconColor="#16c5d5"
                />


                <RiskCard
                    label="HEAT RISK"
                    title="Heat Risk"
                    value={
                        heatRisk
                    }
                    icon={
                        <Thermometer
                            size={21}
                        />
                    }
                    iconColor="#ff8018"
                />


                {/* AI RECOMMENDATION */}

                <div
                    style={{
                        background:
                            "linear-gradient(135deg, #092b2b, #07353a)",
                        border:
                            "1px solid #164c50",
                        borderRadius: "10px",
                        padding: "18px",
                        minHeight: "145px"
                    }}
                >

                    <div
                        style={{
                            color: "#7d9ab9",
                            fontSize: "9px",
                            fontWeight: "700",
                            letterSpacing:
                                "0.8px",
                            marginBottom: "8px"
                        }}
                    >
                        AI RECOMMENDATION
                    </div>

                    <div
                        style={{
                            display: "flex",
                            alignItems: "center",
                            gap: "7px",
                            color: "#18e879",
                            fontSize: "17px",
                            fontWeight: "700",
                            marginBottom: "12px"
                        }}
                    >

                        <ShieldCheck
                            size={19}
                        />

                        ClimateGuard Insight

                    </div>

                    <p
                        style={{
                            color: "#9db0cc",
                            fontSize: "12px",
                            lineHeight: "1.6",
                            margin: 0
                        }}
                    >
                        {getRecommendation()}
                    </p>

                </div>

            </div>


            {/* ==================================================
                LOCATION STATUS
            ================================================== */}

            <div
                style={{
                    display: "flex",
                    alignItems: "center",
                    gap: "7px",
                    marginTop: "18px",
                    color: "#7088a8",
                    fontSize: "11px"
                }}
            >

                <MapPin
                    size={13}
                    color="#18e879"
                />

                Showing climate risk for{" "}

                <strong
                    style={{
                        color: "#a9bad1"
                    }}
                >
                    {risk?.displayName ||
                        location}
                </strong>

            </div>


            {/* ==================================================
                STYLE
            ================================================== */}

            <style>
                {`

                    .spin {
                        animation:
                            riskSpin 1s linear infinite;
                    }

                    @keyframes riskSpin {

                        from {
                            transform: rotate(0deg);
                        }

                        to {
                            transform: rotate(360deg);
                        }

                    }

                    @media (max-width: 800px) {

                        .risk-grid {
                            grid-template-columns: 1fr !important;
                        }

                    }

                `}
            </style>

        </div>
    );
}


// ======================================================
// RISK CARD
// ======================================================

function RiskCard({
    label,
    title,
    value,
    icon,
    iconColor
}) {

    const safeValue =
        Math.min(
            100,
            Math.max(
                0,
                Number(value) || 0
            )
        );


    const isHeat =
        title.includes("Heat");


    return (

        <div
            style={{
                background: "#12233b",
                border:
                    "1px solid #29415f",
                borderRadius: "10px",
                padding: "18px",
                minHeight: "110px"
            }}
        >

            <div
                style={{
                    display: "flex",
                    justifyContent:
                        "space-between",
                    alignItems:
                        "flex-start"
                }}
            >

                <div>

                    <div
                        style={{
                            color: "#18e879",
                            fontSize: "9px",
                            fontWeight: "700",
                            letterSpacing:
                                "0.8px",
                            marginBottom: "5px"
                        }}
                    >
                        {label}
                    </div>

                    <h2
                        style={{
                            margin: 0,
                            fontSize: "17px"
                        }}
                    >
                        {title}
                    </h2>

                </div>

                <div
                    style={{
                        color: iconColor
                    }}
                >
                    {icon}
                </div>

            </div>


            <div
                style={{
                    display: "flex",
                    justifyContent:
                        "space-between",
                    alignItems: "center",
                    marginTop: "25px",
                    marginBottom: "7px"
                }}
            >

                <span
                    style={{
                        fontSize: "12px",
                        color: "#ffffff"
                    }}
                >
                    {isHeat
                        ? "Risk Score"
                        : "Probability"}
                </span>

                <strong
                    style={{
                        fontSize: "13px"
                    }}
                >
                    {safeValue}
                    {!isHeat && "%"}
                </strong>

            </div>


            <div
                style={{
                    width: "100%",
                    height: "8px",
                    background: "#e5e9ef",
                    borderRadius: "10px",
                    overflow: "hidden"
                }}
            >

                <div
                    style={{
                        width:
                            `${safeValue}%`,
                        height: "100%",
                        background:
                            iconColor,
                        borderRadius: "10px",
                        transition:
                            "width 0.5s ease"
                    }}
                />

            </div>

        </div>
    );
}