import {usePluginText} from "@notnotype/nb-plugin-sdk/text/browser";
import type zhCN from "../locales/zh-CN.json";
export const usePlotText = () => usePluginText<typeof zhCN>("danieldexter.relation-map");
