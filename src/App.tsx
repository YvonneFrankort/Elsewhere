
import { BrowserRouter, Routes, Route } from "react-router-dom";
import { useState } from "react";

import InfoMapShell from "./pages/InfoMapShell";
import MemoryMapShell from "./pages/MemoryMapShell";

import { AuthProvider, useAuth } from "./auth/AuthProvider";
import AuthScreen from "./auth/AuthScreen";
import { signOut } from "./auth/authService";

import PasswordRecoveryScreen from "./auth/PasswordRecoveryScreen";
import { claimLocalDataForAccount } from "./map/memory/data/memoryDatabase";

function MapSwitcher({
  isConnected,
  email,
  onConnectAccount,
  onDisconnectAccount,
}: {
  isConnected: boolean;
  email: string | undefined;
  onConnectAccount: () => void;
  onDisconnectAccount: () => void;
}) {
  const [activeMap, setActiveMap] = useState<"explorer" | "memory">(
    "explorer"
  );

  return (
    <>
      {activeMap === "explorer" && (
        <InfoMapShell
          onOpenMemoryMap={() => setActiveMap("memory")}
          isConnected={isConnected}
          email={email}
          onConnectAccount={onConnectAccount}
          onDisconnectAccount={onDisconnectAccount}
        />
      )}

      {activeMap === "memory" && (
        <MemoryMapShell
          onBack={() => setActiveMap("explorer")}
        />
      )}
    </>
  );
}

function AppContent() {
  const {
    status,
    user,
    isRecoveringPassword,
    refreshAuthState,
  } = useAuth();

  const [claiming, setClaiming] = useState(false);

  const [showAuthScreen, setShowAuthScreen] = useState(false);
  const [error, setError] = useState("");

  async function handleSignOut() {
    setError("");

    try {
      await signOut();
    } catch (err) {
      setError(
        err instanceof Error ? err.message : "Could not sign out."
      );
    }
  }

  async function handleClaimLocalData() {
    if (!user) return;

    setError("");
    setClaiming(true);

    try {
      await claimLocalDataForAccount(
        user.id,
        new Date().toISOString()
      );

      await refreshAuthState();
    } catch (err) {
      setError(
        err instanceof Error
          ? err.message
          : "Could not complete account setup."
      );
    } finally {
      setClaiming(false);
    }
  }

  if (isRecoveringPassword) {
    return <PasswordRecoveryScreen />;
  }

  if (status === "loading") {
    return <p>Loading Elsewhere...</p>;
  }

  if (status === "signed-out") {
    return <AuthScreen />;
  }

  if (status === "account-mismatch") {
    return (
      <main>
        <h1>Elsewhere</h1>
        <p>
          This device's local memories belong to a different account.
          They cannot be opened with this account.
        </p>
        <button onClick={handleSignOut}>
          Sign out
        </button>
        {error && <p role="alert">{error}</p>}
      </main>
    );
  }

  if (status === "claim-required") {
    return (
      <main>
        <h1>Elsewhere</h1>
        <p>
          Your email is verified. The local data on this device
          needs to be associated with your account.
        </p>

        <button
          onClick={handleClaimLocalData}
          disabled={claiming}
        >
          {claiming ? "Setting up..." : "Associate local data"}
        </button>

        <button onClick={handleSignOut}>
          Sign out
        </button>

        {error && <p role="alert">{error}</p>}
      </main>
    );
  }

  if (showAuthScreen && status !== "authenticated") {
    return (
      <AuthScreen
        onCancel={() => setShowAuthScreen(false)}
      />
    );
  }

  return (
    <>
      <MapSwitcher
        isConnected={status === "authenticated"}
        email={user?.email}
        onConnectAccount={() => setShowAuthScreen(true)}
        onDisconnectAccount={handleSignOut}
      />
    </>
  );
}

function App() {
  return (
    <BrowserRouter>
      <AuthProvider>
        <Routes>
          <Route path="/" element={<AppContent />} />
        </Routes>
      </AuthProvider>
    </BrowserRouter>
  );
}

export default App;
