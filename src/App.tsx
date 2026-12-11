import { useEffect, useState } from "react";
import { invoke } from "@tauri-apps/api/core";
import { getCurrentWebviewWindow } from "@tauri-apps/api/webviewWindow";
import { HomePage } from "./pages/HomePage";
import { TutorialPage } from "./pages/TutorialPage";
import { SetupPage } from "./pages/SetupPage";
import { TableChiefPage } from "./pages/TableChiefPage";
import { PublicDisplayPage } from "./pages/PublicDisplayPage";
import { HistoryPage } from "./pages/HistoryPage";
import { TournamentsPage } from "./pages/TournamentsPage";
import type {
  MatchConfig,
  MatchHistoryRecord,
  MatchSnapshot,
} from "./types/match";
import type { Tournament } from "./types/brackets";

type Screen = "home" | "tutorial" | "setup" | "table" | "history" | "tournaments";

interface AppInfo {
  name: string;
  version: string;
  stage: number;
}

function isPublicWindow(): boolean {
  if (typeof window === "undefined") return false;
  try {
    if (getCurrentWebviewWindow().label === "public") {
      return true;
    }
  } catch {
    // Fallback si se abre fuera de Tauri
  }
  const params = new URLSearchParams(window.location.search);
  return params.get("view") === "public";
}

export function App() {
  const [screen, setScreen] = useState<Screen>("home");
  const [appVersion, setAppVersion] = useState("1.1.0");
  const [historyCount, setHistoryCount] = useState(0);
  const [tournamentCount, setTournamentCount] = useState(0);
  const [lastConfig, setLastConfig] = useState<MatchConfig | null>(null);
  const [activeMatch, setActiveMatch] = useState<MatchSnapshot | null>(null);
  const [returnTournamentId, setReturnTournamentId] = useState<string | null>(
    null
  );

  const publicView = isPublicWindow();

  useEffect(() => {
    if (publicView) return;
    invoke<AppInfo>("get_app_info")
      .then((info) => {
        if (info?.version) {
          setAppVersion(info.version);
        }
      })
      .catch(() => {});
  }, [publicView]);

  useEffect(() => {
    if (publicView || screen !== "home") return;
    invoke<MatchHistoryRecord[]>("get_history")
      .then((list) => setHistoryCount(list.length))
      .catch(() => {});
    invoke<Tournament[]>("list_tournaments")
      .then((list) => setTournamentCount(list.length))
      .catch(() => {});
  }, [publicView, screen]);

  if (publicView) {
    return <PublicDisplayPage />;
  }

  if (screen === "tutorial") {
    return (
      <TutorialPage
        onBackHome={() => setScreen("home")}
        onGoSetup={() => setScreen("setup")}
      />
    );
  }

  if (screen === "tournaments") {
    return (
      <TournamentsPage
        initialTournamentId={returnTournamentId}
        defaultMatchConfig={lastConfig}
        onBackHome={() => {
          setReturnTournamentId(null);
          setScreen("home");
        }}
        onLaunchBracketMatch={(snapshot, tournamentId) => {
          setLastConfig(snapshot.config);
          setActiveMatch(snapshot);
          setReturnTournamentId(tournamentId);
          setScreen("table");
        }}
      />
    );
  }

  if (screen === "history") {
    return (
      <HistoryPage
        onBackHome={() => setScreen("home")}
        onGoSetup={() => setScreen("setup")}
      />
    );
  }

  if (screen === "setup") {
    return (
      <SetupPage
        initialConfig={lastConfig}
        onBackHome={() => setScreen("home")}
        onGoTutorial={() => setScreen("tutorial")}
        onMatchCreated={(snapshot) => {
          setLastConfig(snapshot.config);
          setActiveMatch(snapshot);
          setScreen("table");
        }}
      />
    );
  }

  if (screen === "table" && activeMatch) {
    return (
      <TableChiefPage
        initialSnapshot={activeMatch}
        onPrepareNextMatch={() => setScreen("setup")}
        onReturnToBracket={(tournamentId) => {
          setReturnTournamentId(tournamentId);
          setScreen("tournaments");
        }}
        onBackHome={() => setScreen("home")}
      />
    );
  }

  return (
    <HomePage
      appVersion={appVersion}
      historyCount={historyCount}
      tournamentCount={tournamentCount}
      onGoSetup={() => setScreen("setup")}
      onGoTournaments={() => {
        setReturnTournamentId(null);
        setScreen("tournaments");
      }}
      onGoTutorial={() => setScreen("tutorial")}
      onGoHistory={() => setScreen("history")}
    />
  );
}

export default App;
