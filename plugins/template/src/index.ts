import { findByProps } from "@vendetta/metro";
import { React } from "@vendetta/metro/common";
import { before, after } from "@vendetta/patcher";
import { storage } from "@vendetta/plugin";
import { useProxy } from "@vendetta/storage";
import { getAssetIDByName } from "@vendetta/ui/assets";
import { Forms } from "@vendetta/ui/components";
import { showToast } from "@vendetta/ui/toasts";

const { FormRow, FormSwitchRow, FormSection } = Forms as any;

if (!(storage as any).hiddenIds) (storage as any).hiddenIds = [];
if (typeof (storage as any).showMenuOption !== "boolean") (storage as any).showMenuOption = false;

const FluxDispatcher = findByProps("dispatch", "subscribe");
const ActionSheet = findByProps("openLazy", "hideActionSheet");

let patches: (() => void)[] = [];

function removeMessageFromView(channelId: string, messageId: string) {
    FluxDispatcher.dispatch({
        type: "MESSAGE_DELETE",
        channelId: channelId,
        id: messageId,
        mlDeleted: true
    });
}

function Settings() {
    useProxy(storage);

    return React.createElement(
        FormSection,
        { title: "Ustawienia" },
        React.createElement(FormSwitchRow, {
            label: "Pokaz opcje Ukryj lokalnie w menu",
            subLabel: "Dodaje przycisk do menu po przytrzymaniu wiadomosci lub wpisu o polaczeniu.",
            leading: React.createElement(FormRow.Icon, {
                source: getAssetIDByName("ic_eye_slash")
            }),
            value: (storage as any).showMenuOption,
            onValueChange: (val: boolean) => {
                (storage as any).showMenuOption = val;
            }
        })
    );
}

export default {
    onLoad() {
        patches.push(
            before("openLazy", ActionSheet, ([component, key, args]: any[]) => {
                if (key !== "MessageLongPressActionSheet") return;
                if (!(storage as any).showMenuOption) return;

                component.then((instance: any) => {
                    const unpatchSheet = after("default", instance, (_: any, res: any) => {
                        React.useEffect(() => () => unpatchSheet(), []);

                        const message = args?.message;
                        if (!message) return;

                        const buttons = res?.props?.children?.props?.children?.props?.children;
                        if (!Array.isArray(buttons)) return;

                        if (buttons.some((b: any) => b && b.key === "hide-locally-btn")) return;

                        buttons.push(
                            React.createElement(FormRow, {
                                key: "hide-locally-btn",
                                label: "Ukryj lokalnie",
                                leading: React.createElement(FormRow.Icon, {
                                    source: getAssetIDByName("ic_eye_slash")
                                }),
                                onPress: () => {
                                    if (!(storage as any).hiddenIds.includes(message.id)) {
                                        (storage as any).hiddenIds.push(message.id);
                                    }

                                    removeMessageFromView(message.channel_id, message.id);
                                    ActionSheet.hideActionSheet();
                                    showToast("Ukryto lokalnie", getAssetIDByName("Check"));
                                }
                            })
                        );
                    });
                });
            })
        );

        patches.push(
            before("dispatch", FluxDispatcher, ([event]: any[]) => {
                if (!event) return;

                if (event.type === "LOAD_MESSAGES_SUCCESS" && Array.isArray(event.messages)) {
                    event.messages = event.messages.filter(
                        (msg: any) => !(storage as any).hiddenIds.includes(msg.id)
                    );
                }

                if (event.type === "MESSAGE_UPDATE" && event.message) {
                    if ((storage as any).hiddenIds.includes(event.message.id)) {
                        event.type = "NOOP_IGNORED_UPDATE";
                    }
                }
            })
        );
    },

    onUnload() {
        patches.forEach((unpatch) => unpatch());
        patches = [];
    },

    settings: Settings
};
