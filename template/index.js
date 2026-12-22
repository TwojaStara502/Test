var plugin = (() => {
  var __defProp = Object.defineProperty;
  var __getOwnPropDesc = Object.getOwnPropertyDescriptor;
  var __getOwnPropNames = Object.getOwnPropertyNames;
  var __hasOwnProp = Object.prototype.hasOwnProperty;
  var __require = /* @__PURE__ */ ((x) => typeof require !== "undefined" ? require : typeof Proxy !== "undefined" ? new Proxy(x, {
    get: (a, b) => (typeof require !== "undefined" ? require : a)[b]
  }) : x)(function(x) {
    if (typeof require !== "undefined") return require.apply(this, arguments);
    throw Error('Dynamic require of "' + x + '" is not supported');
  });
  var __export = (target, all) => {
    for (var name in all)
      __defProp(target, name, { get: all[name], enumerable: true });
  };
  var __copyProps = (to, from, except, desc) => {
    if (from && typeof from === "object" || typeof from === "function") {
      for (let key of __getOwnPropNames(from))
        if (!__hasOwnProp.call(to, key) && key !== except)
          __defProp(to, key, { get: () => from[key], enumerable: !(desc = __getOwnPropDesc(from, key)) || desc.enumerable });
    }
    return to;
  };
  var __toCommonJS = (mod) => __copyProps(__defProp({}, "__esModule", { value: true }), mod);

  // plugins/template/src/index.ts
  var index_exports = {};
  __export(index_exports, {
    default: () => index_default
  });
  var import_metro = __require("@vendetta/metro");
  var import_common = __require("@vendetta/metro/common");
  var import_patcher = __require("@vendetta/patcher");
  var import_plugin = __require("@vendetta/plugin");
  var import_storage = __require("@vendetta/storage");
  var import_assets = __require("@vendetta/ui/assets");
  var import_components = __require("@vendetta/ui/components");
  var import_toasts = __require("@vendetta/ui/toasts");
  var { FormRow, FormSwitchRow, FormSection } = import_components.Forms;
  if (!import_plugin.storage.hiddenIds) import_plugin.storage.hiddenIds = [];
  if (typeof import_plugin.storage.showMenuOption !== "boolean") import_plugin.storage.showMenuOption = false;
  var FluxDispatcher = (0, import_metro.findByProps)("dispatch", "subscribe");
  var ActionSheet = (0, import_metro.findByProps)("openLazy", "hideActionSheet");
  var patches = [];
  function removeMessageFromView(channelId, messageId) {
    FluxDispatcher.dispatch({
      type: "MESSAGE_DELETE",
      channelId,
      id: messageId,
      mlDeleted: true
    });
  }
  function Settings() {
    (0, import_storage.useProxy)(import_plugin.storage);
    return import_common.React.createElement(
      FormSection,
      { title: "Ustawienia" },
      import_common.React.createElement(FormSwitchRow, {
        label: "Pokaz opcje Ukryj lokalnie w menu",
        subLabel: "Dodaje przycisk do menu po przytrzymaniu wiadomosci lub wpisu o polaczeniu.",
        leading: import_common.React.createElement(FormRow.Icon, {
          source: (0, import_assets.getAssetIDByName)("ic_eye_slash")
        }),
        value: import_plugin.storage.showMenuOption,
        onValueChange: (val) => {
          import_plugin.storage.showMenuOption = val;
        }
      })
    );
  }
  var index_default = {
    onLoad() {
      patches.push(
        (0, import_patcher.before)("openLazy", ActionSheet, ([component, key, args]) => {
          if (key !== "MessageLongPressActionSheet") return;
          if (!import_plugin.storage.showMenuOption) return;
          component.then((instance) => {
            const unpatchSheet = (0, import_patcher.after)("default", instance, (_, res) => {
              import_common.React.useEffect(() => () => unpatchSheet(), []);
              const message = args?.message;
              if (!message) return;
              const buttons = res?.props?.children?.props?.children?.props?.children;
              if (!Array.isArray(buttons)) return;
              if (buttons.some((b) => b && b.key === "hide-locally-btn")) return;
              buttons.push(
                import_common.React.createElement(FormRow, {
                  key: "hide-locally-btn",
                  label: "Ukryj lokalnie",
                  leading: import_common.React.createElement(FormRow.Icon, {
                    source: (0, import_assets.getAssetIDByName)("ic_eye_slash")
                  }),
                  onPress: () => {
                    if (!import_plugin.storage.hiddenIds.includes(message.id)) {
                      import_plugin.storage.hiddenIds.push(message.id);
                    }
                    removeMessageFromView(message.channel_id, message.id);
                    ActionSheet.hideActionSheet();
                    (0, import_toasts.showToast)("Ukryto lokalnie", (0, import_assets.getAssetIDByName)("Check"));
                  }
                })
              );
            });
          });
        })
      );
      patches.push(
        (0, import_patcher.before)("dispatch", FluxDispatcher, ([event]) => {
          if (!event) return;
          if (event.type === "LOAD_MESSAGES_SUCCESS" && Array.isArray(event.messages)) {
            event.messages = event.messages.filter(
              (msg) => !import_plugin.storage.hiddenIds.includes(msg.id)
            );
          }
          if (event.type === "MESSAGE_UPDATE" && event.message) {
            if (import_plugin.storage.hiddenIds.includes(event.message.id)) {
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
  return __toCommonJS(index_exports);
})();
plugin.default;
