import { TanStackDevtools } from "@tanstack/react-devtools";
import { hotkeysDevtoolsPlugin } from "@tanstack/react-hotkeys-devtools";
import { ReactQueryDevtoolsPanel } from "@tanstack/react-query-devtools";
import { TanStackRouterDevtoolsPanel } from "@tanstack/react-router-devtools";

const HIDDEN_HEADER_CONTROLS = `[data-testid="tsd-tab-marketplace"], [data-testid="tsd-tab-seo"], [data-testid="workbench-collapse-toggle"] { display: none; }`;

export default function DevDevtools() {
    return (
        <>
            {/* TanStack Devtools has no option to hide these header controls, which a game does not need:
                the Marketplace and SEO tabs, and the toggle that folds the plugin strip. */}
            <style>{HIDDEN_HEADER_CONTROLS}</style>
            <TanStackDevtools
                config={{
                    // First session only: start as a slim tab docked to the right edge, near the top.
                    // Once the trigger is moved, the position saved in local storage wins.
                    triggerEdge: "right",
                    triggerCoords: { x: 100, y: 15 },
                    customTrigger: (
                        <img
                            src="/icon.png"
                            alt="Open the devtools"
                            className="size-10 rounded-full bg-white p-1 shadow-md"
                            draggable={false}
                        />
                    ),
                }}
                plugins={[
                    {
                        name: "UI screens",
                        render: <TanStackRouterDevtoolsPanel />,
                    },
                    { ...hotkeysDevtoolsPlugin(), name: "Hotkeys" },
                    {
                        name: "UI cache",
                        render: <ReactQueryDevtoolsPanel />,
                    },
                ]}
            />
        </>
    );
}
