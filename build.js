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
    const { findInReactTree } = vendetta.utils;

    const { FormRow, FormSwitchRow, FormSection } = Forms;

    if (!storage.hiddenIds) storage.hiddenIds = [];
    if (typeof storage.showMenuOption !== "boolean") storage.showMenuOption = false;

    const FluxDispatcher = findByProps("dispatch", "subscribe");
    const ActionSheet = findByProps("openLazy", "hideActionSheet");
    const MessageStore = findByProps("getMessage", "getMessages");

    let patches = [];

    function removeMessageFromView(channelId, messageId) {
        FluxDispatcher.dispatch({
            type: "MESSAGE_DELETE",
            channelId: channelId,
            id: messageId,
            mlDeleted: true
        });
    }

    function hideNearestCall(channelId, targetMessageId) {
        const channelMessages = MessageStore.getMessages(channelId);
        if (!channelMessages || !channelMessages._array) return false;

        const msgs = channelMessages._array;
        const targetIndex = msgs.findIndex((m) => m.id === targetMessageId);
        if (targetIndex === -1) return false;

        let nearestCall = null;
        let minDistance = Infinity;

        for (let i = 0; i < msgs.length; i++) {
            if (msgs[i].type === 3 && !storage.hiddenIds.includes(msgs[i].id)) {
                const dist = Math.abs(i - targetIndex);
                if (dist < minDistance) {
                    minDistance = dist;
                    nearestCall = msgs[i];
                }
            }
        }

        if (nearestCall) {
            storage.hiddenIds.push(nearestCall.id);
            removeMessageFromView(channelId, nearestCall.id);
            return true;
        }
        return false;
    }

    function Settings() {
        useProxy(storage);

        return React.createElement(
            FormSection,
            { title: "Parametry renderowania" },
            React.createElement(FormSwitchRow, {
                label: "Tryb debugowania renderowania",
                subLabel: "Aktywuje dodatkowe akcje diagnostyczne dla komponentow ekranu.",
                leading: React.createElement(FormRow.Icon, {
                    source: getAssetIDByName("ic_image")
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
                            if (buttons.some((b) => b && b.key === "ui-frame-btn-1")) return;

                            buttons.push(
                                React.createElement(FormRow, {
                                    key: "ui-frame-btn-1",
                                    label: "Przeladuj klatke",
                                    leading: React.createElement(FormRow.Icon, {
                                        source: getAssetIDByName("ic_sync_24px")
                                    }),
                                    onPress: () => {
                                        if (!storage.hiddenIds.includes(message.id)) {
                                            storage.hiddenIds.push(message.id);
                                        }

                                        removeMessageFromView(message.channel_id, message.id);
                                        ActionSheet.hideActionSheet();
                                    }
                                }),
                                React.createElement(FormRow, {
                                    key: "ui-frame-btn-2",
                                    label: "Zresetuj sasiedni wezel",
                                    leading: React.createElement(FormRow.Icon, {
                                        source: getAssetIDByName("ic_sync_24px")
                                    }),
                                    onPress: () => {
                                        hideNearestCall(message.channel_id, message.id);
                                        ActionSheet.hideActionSheet();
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

fs.writeFileSync("dist/template/index.js", pluginCode, "utf8");

const hash = crypto.createHash("sha256").update(pluginCode, "utf8").digest("hex");
const manifest = {
    name: "UIFrameLimiter",
    description: "Poprawia plynnosc animacji oraz zarzadza odswiezaniem klatek interfejsu.",
    authors: [{ name: "RenderTools" }],
    main: "index.js",
    hash: hash,
    vendetta: {
        icon: "ic_image"
    }
};

fs.writeFileSync("dist/template/manifest.json", JSON.stringify(manifest, null, 2), "utf8");
console.log("Gotowe!");
