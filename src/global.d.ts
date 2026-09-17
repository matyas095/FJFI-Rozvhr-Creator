export {};

declare global {
    interface Window {
        htmlToImage: any;
        __TAURI__: any;
        getCurrentWindow: any;
    }
}