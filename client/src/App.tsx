import { useEffect } from "react";
import { Switch, Route } from "wouter";
import { queryClient, setCsrfToken, apiRequest } from "./lib/queryClient";
import { QueryClientProvider, useQuery } from "@tanstack/react-query";
import { Toaster } from "@/components/ui/toaster";
import { TooltipProvider } from "@/components/ui/tooltip";
import AuthScreen from "@/components/AuthScreen";
import VaultDashboard from "@/pages/VaultDashboard";
import NotFound from "@/pages/not-found";

interface SessionData {
  authenticated: boolean;
  username?: string;
  userId?: string;
  csrfToken?: string;
}

function AppContent() {
  const { data: session, isLoading, refetch } = useQuery<SessionData | null>({
    queryKey: ["/api/auth/session"],
    retry: false,
    staleTime: 0,
  });

  useEffect(() => {
    if (session?.csrfToken) {
      setCsrfToken(session.csrfToken);
    }
  }, [session?.csrfToken]);

  const handleAuthenticated = (username: string) => {
    refetch();
  };

  const handleLogout = async () => {
    try {
      await apiRequest("POST", "/api/auth/logout");
      queryClient.invalidateQueries({ queryKey: ["/api/auth/session"] });
      refetch();
    } catch (error) {
      console.error("Logout error:", error);
    }
  };

  if (isLoading) {
    return (
      <div className="min-h-screen bg-background flex items-center justify-center scanlines">
        <div className="text-primary terminal-glow animate-pulse">
          INITIALIZING SECURE SESSION...
        </div>
      </div>
    );
  }

  const isAuthenticated = session?.authenticated ?? false;
  const username = session?.username || "user";

  return (
    <>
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
    </>
  );
}

function App() {
  return (
    <QueryClientProvider client={queryClient}>
      <TooltipProvider>
        <AppContent />
      </TooltipProvider>
    </QueryClientProvider>
  );
}

export default App;
