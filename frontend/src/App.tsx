import React from "react";
import { BrowserRouter } from "react-router-dom";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { AuthProvider } from "./shared/contexts/AuthContext";
import { AppShell } from "./components/AppShell";
import { AppRoutes } from "./routes";
import { firebaseConfigError } from "./shared/api/firebase";
import { FirebaseConfigError } from "./components/FirebaseConfigError";

const queryClient = new QueryClient({
  defaultOptions: {
    queries: {
      retry: 1,
      refetchOnWindowFocus: false,
    },
  },
});

export const App: React.FC = () => {
  if (firebaseConfigError) {
    return <FirebaseConfigError errorMessage={firebaseConfigError} />;
  }

  return (
    <QueryClientProvider client={queryClient}>
      <AuthProvider>
        <BrowserRouter>
          <AppShell>
            <AppRoutes />
          </AppShell>
        </BrowserRouter>
      </AuthProvider>
    </QueryClientProvider>
  );
};

export default App;
