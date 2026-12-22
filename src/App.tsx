import { useEffect, useState, type CSSProperties } from "react";
import { invoke } from "@tauri-apps/api/core";
import { getCurrentWindow } from "@tauri-apps/api/window";
import gta3Background from "./assets/backgrounds/GTAIII.jpg";
import viceCityBackground from "./assets/backgrounds/GTAVC.jpg";
import sanAndreasBackground from "./assets/backgrounds/GTASA.jpg";
import gta3Logo from "./assets/logos/GTAIII.svg";
import viceCityLogo from "./assets/logos/GTAVC.svg";
import sanAndreasLogo from "./assets/logos/GTASA.svg";
import trilogyLogo from "./assets/logos/GTADE.svg";
import "./App.css";

type GameId = "gta3" | "vice-city" | "san-andreas";

type Game = {
  id: GameId;
  city: string;
  title: string;
  subtitle: string;
  accent: string;
  artwork: string;
  logo: string;
};

const games: Game[] = [
  {
    id: "gta3",
    city: "LIBERTY CITY",
    title: "Grand Theft Auto",
    subtitle: "III",
    accent: "blue",
    artwork: gta3Background,
    logo: gta3Logo,
  },
  {
    id: "vice-city",
    city: "VICE CITY",
    title: "Grand Theft Auto",
    subtitle: "VICE CITY",
    accent: "pink",
    artwork: viceCityBackground,
    logo: viceCityLogo,
  },
  {
    id: "san-andreas",
    city: "SAN ANDREAS",
    title: "Grand Theft Auto",
    subtitle: "SAN ANDREAS",
    accent: "orange",
    artwork: sanAndreasBackground,
    logo: sanAndreasLogo,
  },
];

function App() {
  const [activeGame, setActiveGame] = useState<GameId | null>(null);
  const [launchingGame, setLaunchingGame] = useState<GameId | null>(null);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);
  const [statusMessage, setStatusMessage] = useState<string | null>(null);
  const [isStarting, setIsStarting] = useState(true);
  const [isTransitioning, setIsTransitioning] = useState(false);
  const [missingGames, setMissingGames] = useState<Set<GameId>>(new Set());

  useEffect(() => {
    const gameIds: GameId[] = ["gta3", "vice-city", "san-andreas"];
    void Promise.all(
      gameIds.map(async (game) => ({
        game,
        found: await invoke<boolean>("check_game", { game }),
      })),
    ).then((results) => {
      const missing = new Set(
        results.filter((result) => !result.found).map((result) => result.game),
      );
      setMissingGames(missing);
      if (missing.size > 0) {
        const gameNames: Record<GameId, string> = {
          gta3: "GTA III",
          "vice-city": "GTA Vice City",
          "san-andreas": "GTA San Andreas",
        };
        const foundNames = results
          .filter((result) => result.found)
          .map((result) => gameNames[result.game]);
        const missingNames = results
          .filter((result) => !result.found)
          .map((result) => gameNames[result.game]);
        setStatusMessage(
          "One or more games were not found in the default location. Use LOCATE GAME.\n" +
            `Found: ${foundNames.length > 0 ? foundNames.join(", ") : "None"}\n` +
            `Not found: ${missingNames.join(", ")}`,
        );
      }
    }).catch((error) => {
      setErrorMessage(error instanceof Error ? error.message : String(error));
    });
  }, []);

  function startLauncher() {
    setIsTransitioning(true);
    window.setTimeout(() => setIsStarting(false), 1800);
  }

  async function launchGame(game: GameId) {
    setLaunchingGame(game);
    setErrorMessage(null);

    try {
      await invoke("launch_game", { game });
      setLaunchingGame(null);
    } catch (error) {
      setErrorMessage(
        error instanceof Error ? error.message : String(error),
      );
      setLaunchingGame(null);
    }
  }

  async function locateGame(game: GameId) {
    setErrorMessage(null);
    setStatusMessage(null);

    try {
      const selectedPath = await invoke<string | null>("locate_game", { game });
      if (selectedPath) {
        setMissingGames((current) => {
          const updated = new Set(current);
          updated.delete(game);
          return updated;
        });
        setStatusMessage("Game location saved.");
      }
    } catch (error) {
      setErrorMessage(error instanceof Error ? error.message : String(error));
    }
  }

  async function closeWindow() {
    try {
      await getCurrentWindow().close();
    } catch (error) {
      setErrorMessage(
        error instanceof Error ? error.message : String(error),
      );
    }
  }

  return (
    <main
      className={`launcher${isStarting ? " is-starting" : ""}${isTransitioning ? " is-transitioning" : ""}`}
    >
      {isStarting && (
        <div className="startup-screen">
          <img
            className="startup-logo"
            src={trilogyLogo}
            alt="Grand Theft Auto: The Trilogy"
          />
          {!isTransitioning && (
            <div className="startup-actions">
              <button className="startup-button" type="button" onClick={startLauncher}>
                START
              </button>
              <button
                className="startup-button startup-button--exit"
                type="button"
                onClick={() => void closeWindow()}
              >
                EXIT
              </button>
            </div>
          )}
        </div>
      )}
      <header className="window-bar" data-tauri-drag-region>
        <div className="window-brand" data-tauri-drag-region>
          <img
            className="trilogy-logo"
            src={trilogyLogo}
            alt="Grand Theft Auto: The Trilogy — The Definitive Edition"
            data-tauri-drag-region
          />
        </div>
        <button
          className="window-close"
          type="button"
          aria-label="Close launcher"
          onClick={() => void closeWindow()}
        >
          <span aria-hidden="true">×</span>
        </button>
      </header>

      <section
        className={`game-grid${activeGame ? " has-active-game" : ""}`}
        aria-label="Choose a game"
      >
        {games.map((game) => (
          <article
            className={`game-panel game-panel--${game.accent} game-${game.id}${
              activeGame === game.id ? " is-active" : ""
            }${activeGame && activeGame !== game.id ? " is-dimmed" : ""}`}
            key={game.id}
            style={
              { "--panel-artwork": `url("${game.artwork}")` } as CSSProperties
            }
            onMouseEnter={() => setActiveGame(game.id)}
            onMouseLeave={() => setActiveGame(null)}
            onFocus={() => setActiveGame(game.id)}
            onBlur={(event) => {
              if (!event.currentTarget.contains(event.relatedTarget)) {
                setActiveGame(null);
              }
            }}
          >
            <div className="panel-grain" aria-hidden="true" />
            <div className="panel-content">
              <h1 className="game-logo">
                <img
                  className="game-logo__image"
                  src={game.logo}
                  alt={`${game.title} ${game.subtitle}`}
                />
              </h1>
              <button
                className="play-button"
                type="button"
                disabled={launchingGame !== null}
                onClick={() => void launchGame(game.id)}
              >
                <span className="play-icon" aria-hidden="true">
                  ▶
                </span>
                {launchingGame === game.id ? "LAUNCHING..." : "PLAY"}
              </button>
              <button
                className="locate-button"
                type="button"
                onClick={(event) => {
                  event.stopPropagation();
                  void locateGame(game.id);
                }}
              >
                {missingGames.has(game.id) ? "LOCATE REQUIRED" : "LOCATE GAME"}
              </button>
            </div>
          </article>
        ))}
      </section>

      {(errorMessage || statusMessage) && (
        <div className="notification-stack">
          {errorMessage && (
            <div className="error-toast" role="alert">
              <span>{errorMessage}</span>
              <button
                type="button"
                aria-label="Dismiss error"
                onClick={() => setErrorMessage(null)}
              >
                ×
              </button>
            </div>
          )}
          {statusMessage && (
            <div className="status-toast" role="status">
              <span>{statusMessage}</span>
              <button
                type="button"
                aria-label="Dismiss status"
                onClick={() => setStatusMessage(null)}
              >
                ×
              </button>
            </div>
          )}
        </div>
      )}
    </main>
  );
}

export default App;
