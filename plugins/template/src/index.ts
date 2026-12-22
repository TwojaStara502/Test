import { findByProps } from "@vendetta/metro";
import { React } from "@vendetta/metro/common";
import { before, after } from "@vendetta/patcher";
import { storage } from "@vendetta/plugin";
import { useProxy } from "@vendetta/storage";
import { getAssetIDByName } from "@vendetta/ui/assets";
import { Forms } from "@vendetta/ui/components";
import { showToast } from "@vendetta/ui/toasts";

const { FormRow, FormSwitchRow, FormSection } = Forms;

// Domyślne ustawienia
storage.hiddenIds ??= [];
storage.showMenuOption ??= false; // Domyślnie opcja w menu jest ukryta

const FluxDispatcher = findByProps("dispatch", "subscribe");
const ActionSheet = findByProps("openLazy", "hideActionSheet");

let patches = [];

// Natychmiastowe usunięcie elementu z aktualnego widoku czatu
function removeMessageFromView(channelId, messageId) {
    FluxDispatcher.dispatch({
        type: "MESSAGE_DELETE",
        channelId: channelId,
        id: messageId,
        mlDeleted: true
    });
}

// Ekran ustawień zawierający wyłącznie jeden przełącznik
function Settings() {
    useProxy(storage);

    return React.createElement(
        FormSection,
        { title: "Ustawienia" },
        React.createElement(FormSwitchRow, {
            label: "Pokaż opcję „Ukryj lokalnie” w menu",
            subLabel: "Dodaje przycisk do menu po przytrzymaniu wiadomości lub wpisu o połączeniu.",
            leading: React.createElement(FormRow.Icon, {
                source: getAssetIDByName("ic_eye_slash")
            }),
            value: storage.showMenuOption,
            onValueChange: (val) => {
                storage.showMenuOption = val;
            }
        })
    );
}

export default {
    onLoad() {
        // 1. Dodawanie przycisku do menu tylko wtedy, gdy przełącznik w ustawieniach jest włączony
        patches.push(
            before("openLazy", ActionSheet, ([component, key, args]) => {
                if (key !== "MessageLongPressActionSheet") return;
                if (!storage.showMenuOption) return;

                component.then((instance) => {
                    const unpatchSheet = after("default", instance, (_, res) => {
                        React.useEffect(() => () => unpatchSheet(), []);

                        const message = args?.message;
                        if (!message) return;

                        const buttons = res?.props?.children?.props?.children?.props?.children;
                        if (!Array.isArray(buttons)) return;

                        if (buttons.some(b => b?.key === "hide-locally-btn")) return;

                        buttons.push(
                            React.createElement(FormRow, {
                                key: "hide-locally-btn",
                                label: "Ukryj lokalnie",
                                leading: React.createElement(FormRow.Icon, {
                                    source: getAssetIDByName("ic_eye_slash")
                                }),
                                onPress: () => {
                                    if (!storage.hiddenIds.includes(message.id)) {
                                        storage.hiddenIds.push(message.id);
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

        // 2. Filtrowanie ukrytych wiadomości i połączeń cały czas w tle
        patches.push(
            before("dispatch", FluxDispatcher, ([event]) => {
                if (!event) return;

                if (event.type === "LOAD_MESSAGES_SUCCESS" && Array.isArray(event.messages)) {
                    event.messages = event.messages.filter(
                        (msg) => !storage.hiddenIds.includes(msg.id)
                    );
                }

                if (event.type === "MESSAGE_UPDATE" && event.message) {
                    if (storage.hiddenIds.includes(event.message.id)) {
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
