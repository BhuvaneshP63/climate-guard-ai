# ClimateGuard AI

ClimateGuard is a climate safety dashboard for weather monitoring, risk prediction, live maps, and safer route planning.

GitHub repository: [climate-guard-ai](https://github.com/boobesh24bcs049/climate-guard-ai.git)

## React + Vite

This template provides a minimal setup to get React working in Vite with HMR and some ESLint rules.

Currently, two official plugins are available:

- [@vitejs/plugin-react](https://github.com/vitejs/vite-plugin-react/blob/main/packages/plugin-react) uses [Oxc](https://oxc.rs)
- [@vitejs/plugin-react-swc](https://github.com/vitejs/vite-plugin-react/blob/main/packages/plugin-react-swc) uses [SWC](https://swc.rs/)

## React Compiler

The React Compiler is not enabled on this template because of its impact on dev & build performances. To add it, see [this documentation](https://react.dev/learn/react-compiler/installation).

## Expanding the ESLint configuration

If you are developing a production application, we recommend using TypeScript with type-aware lint rules enabled. Check out the [TS template](https://github.com/vitejs/vite/tree/main/packages/create-vite/template-react-ts) for information on how to integrate TypeScript and [`typescript-eslint`](https://typescript-eslint.io) in your project.

### Optional Google map views
Set VITE_GOOGLE_MAPS_API_KEY in frontend/.env.local to a browser key restricted to your app origins and required APIs. Enable Maps Embed API (satellite, panorama, transit), Maps JavaScript API (traffic), and Places API (New) (reviews) in your Google Cloud project with billing configured. Rebuild the frontend. Google receives the displayed location when the user opens a configured view. Offline route export works without Google credentials and contains only the selected road outline.
