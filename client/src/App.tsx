import { useState } from "react";
import { Switch, Route } from "wouter";
import { queryClient } from "./lib/queryClient";
import { QueryClientProvider } from "@tanstack/react-query";
import { Toaster } from "@/components/ui/toaster";
import { TooltipProvider } from "@/components/ui/tooltip";
import AuthScreen from "@/components/AuthScreen";
import VaultDashboard from "@/pages/VaultDashboard";
import NotFound from "@/pages/not-found";

function App() {
  // todo: remove mock functionality - replace with real auth state
  const [isAuthenticated, setIsAuthenticated] = useState(false);
  const [username, setUsername] = useState("");

  const handleAuthenticated = () => {
    setIsAuthenticated(true);
    setUsername("operator");
  };

  const handleLogout = () => {
    setIsAuthenticated(false);
    setUsername("");
  };

  return (
    <QueryClientProvider client={queryClient}>
      <TooltipProvider>
        {isAuthenticated ? (
          <Switch>
            <Route path="/">
              <VaultDashboard username={username} onLogout={handleLogout} />
            </Route>
            <Route component={NotFound} />
          </Switch>
        ) : (
          <AuthScreen mode="login" onAuthenticated={handleAuthenticated} />
        )}
        <Toaster />
      </TooltipProvider>
    </QueryClientProvider>
  );
}

export default App;
