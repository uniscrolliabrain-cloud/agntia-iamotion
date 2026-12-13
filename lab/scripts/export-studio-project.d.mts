export interface StudioExportReceipt {revision:number;frames:number;width:number;height:number;sha256:string;audio:number}
export declare function exportProject(raw:unknown,resolveAsset:(binaryId:string)=>Promise<string|null>,output:string,options?:{signal?:AbortSignal}):Promise<StudioExportReceipt>;
