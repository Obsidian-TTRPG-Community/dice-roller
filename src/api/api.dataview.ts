import { Component, TFile, type App, type EventRef } from "obsidian";
import { getAPI } from "obsidian-dataview";
import type { DvAPIInterface } from "obsidian-dataview/lib/typings/api";
import { Lexer } from "src/lexer/lexer";

declare module "obsidian" {
    interface App {
        plugins: {
            getPlugin: (plugin: string) => Plugin;
        };
    }
    interface MetadataCache {
        on(name: "dataview:index-ready", callback: () => void): EventRef;
    }
}

declare module "obsidian-dataview/lib/data-index/index" {
    interface FullIndex {
        /** Missing in old versions of Dataview. */
        initialized?: boolean;
    }
}

class DVManager extends Component {
    app: App;
    api: DvAPIInterface;

    inline: Map<string, number> = new Map();

    ready: boolean = false;

    initialize(app: App) {
        this.app = app;
        this.api = getAPI();
        this.dataviewReady().then(() => (this.ready = true));
        return this;
    }

    getFieldValueFromActiveFile(field: string): string | null {
        const file = this.app.workspace.getActiveFile();
        if (!file) return null;
        if (!this.canUseDataview || !this.ready) return null;

        return this.api.index.pages.get(file.path)?.fields.get(field) ?? null;
    }

    get canUseDataview() {
        return this.app.plugins.getPlugin("dataview") != null;
    }
    async dataviewReady() {
        return new Promise((resolve) => {
            if (!this.canUseDataview) resolve(false);
            /** Dataview shares its API before it has indexed the vault. Queries miss files until then. */
            const resolveIfIndexed = () => {
                this.api = getAPI();
                if (this.api && this.api.index.initialized !== false) {
                    resolve(true);
                }
            };
            resolveIfIndexed();
            const { metadataCache } = this.app;
            this.registerEvent(
                metadataCache.on("dataview:api-ready", resolveIfIndexed)
            );
            this.registerEvent(
                metadataCache.on("dataview:index-ready", resolveIfIndexed)
            );
        });
    }
}

export const DataviewManager = new DVManager();
