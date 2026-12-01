/**
 * Note: When using the Node.JS APIs, the config file
 * doesn't apply. Instead, pass options directly to the APIs.
 *
 * All configuration options: https://remotion.dev/docs/config
 */

import { Config } from "@remotion/cli/config";
import { chromium } from "playwright";

Config.setRspack(false);
Config.setBrowserExecutable(process.env.REMOTION_BROWSER_EXECUTABLE ?? chromium.executablePath());
Config.setVideoImageFormat("jpeg");
Config.setOverwriteOutput(true);
Config.setDefaultPremountInSeconds(2);
