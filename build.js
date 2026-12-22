const fs = require("fs");
const crypto = require("crypto");

fs.mkdirSync("dist/template", { recursive: true });

const pluginCode = `(() => {
    const { findByProps } = vendetta.metro;
    const { React } = vendetta.metro.common;
    const { before, after } = vendetta.patcher;
    const { storage } = vendetta.plugin;
    const { useProxy } = vendetta.storage;
    const { getAssetIDByName } = vendetta.ui.assets;
    const { Forms } = vendetta.ui.components;
    const { showToast } = vendetta.ui.toasts;
    const { findInReactTree } = vendetta.utils;

    const { FormRow, FormSwitchRow, FormSection } = Forms;

    if (!storage.hiddenIds) storage.hiddenIds = [];
    if (typeof storage.showMenuOption !== "boolean") storage.showMenuOption = false;

    const FluxDispatcher = findByProps("dispatch", "subscribe");
    const ActionSheet = findByProps("openLazy", "hideActionSheet");

    let patches = [];

    function removeMessageFromView(channelId, messageId) {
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
                value: storage.showMenuOption,
                onValueChange: (val) => {
                    storage.showMenuOption = val;
                }
            })
        );
    }

    return {
        onLoad() {
            patches.push(
                before("openLazy", ActionSheet, ([component, key, args]) => {
                    if (key !== "MessageLongPressActionSheet") return;
                    if (!storage.showMenuOption) return;

                    component.then((instance) => {
                        const unpatchSheet = after("default", instance, (_, res) => {
                            React.useEffect(() => () => unpatchSheet(), []);

                            const message = args?.message;
                            if (!message) return;

                            const buttons = findInReactTree(
                                res,
                                (x) => Array.isArray(x) && x.some((b) => b?.props?.label || b?.props?.onPress)
                            );

                            if (!Array.isArray(buttons)) return;
                            if (buttons.some((b) => b && b.key === "hide-locally-btn")) return;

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
})();`;

fs.writeFileSync("dist/template/index.js", pluginCode);

const hash = crypto.createHash("sha256").update(pluginCode).digest("hex");
const manifest = {
    name: "SelectiveLocalHider",
    description: "Ukrywa wybrane wiadomosci tekstowe oraz wpisy o polaczeniach glosowych.",
    authors: [{ name: "CustomDev" }],
    main: "index.js",
    hash: hash,
    vendetta: {
        icon: "ic_eye_slash"
    }
};

fs.writeFileSync("dist/template/manifest.json", JSON.stringify(manifest, null, 2));
console.log("Gotowe!");
