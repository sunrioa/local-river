import { Notice, Plugin } from "obsidian";
import { PLUGIN_NAME } from "./constants";

export default class LocalRiverPlugin extends Plugin {
  async onload(): Promise<void> {
    this.addRibbonIcon("workflow", PLUGIN_NAME, () => {
      new Notice("Local River loaded");
    });
  }
}
