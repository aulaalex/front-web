import { Toaster } from "@/components/ui/sonner";
import { TooltipProvider } from "@/components/ui/tooltip";
import NotFound from "@/pages/NotFound";
import { Route, Switch } from "wouter";
import ErrorBoundary from "./components/ErrorBoundary";
import { ThemeProvider } from "./contexts/ThemeContext";
import Login from "./pages/Login";
import DashboardGeral from "./pages/DashboardGeral";
import DashboardAereo from "./pages/DashboardAereo";
import DashboardHotel from "./pages/DashboardHotel";
import Diversos from "./pages/Diversos";
import Locacao from "./pages/Locacao";
import Administracao from "./pages/Administracao";


function Router() {
  return (
    <Switch>
      <Route path={"/"} component={Login} />
      <Route path={"/login"} component={Login} />
      <Route path={"/dashboard/geral"} component={DashboardGeral} />
      <Route path={"/dashboard/aereo"} component={DashboardAereo} />
      <Route path={"/dashboard/hotel"} component={DashboardHotel} />
      <Route path={"/dashboard/diversos"} component={Diversos} />
      <Route path={"/dashboard/locacao"} component={Locacao} />
      <Route path={"/administracao"} component={Administracao} />
      <Route path={"/404"} component={NotFound} />
      {/* Final fallback route */}
      <Route component={NotFound} />
    </Switch>
  );
}

// NOTE: About Theme
// - First choose a default theme according to your design style (dark or light bg), than change color palette in index.css
//   to keep consistent foreground/background color across components
// - If you want to make theme switchable, pass `switchable` ThemeProvider and use `useTheme` hook

function App() {
  return (
    <ErrorBoundary>
      <ThemeProvider
        defaultTheme="light"
        // switchable
      >
        <TooltipProvider>
          <Toaster />
          <Router />
        </TooltipProvider>
      </ThemeProvider>
    </ErrorBoundary>
  );
}

export default App;
