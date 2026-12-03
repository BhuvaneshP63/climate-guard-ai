import React from "react";
import ReactDOM from "react-dom/client";

import App from "./App";
import "leaflet/dist/leaflet.css";
import "./styles/global.css";
import "./styles/variables.css";
import "./styles/responsive.css";
import "./styles/terrain.css";
import "./styles/spatial.css";

ReactDOM.createRoot(document.getElementById("root")).render(
    <React.StrictMode>
            <App />
    </React.StrictMode>
);
