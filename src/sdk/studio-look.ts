import {z} from 'zod';
const unit=z.number().finite().min(0).max(1);
const color=z.tuple([unit,unit,unit]);
export const StudioLookSchema=z.strictObject({schemaVersion:z.literal(1),gold:color,accent:color,background:color,light:unit,roughness:unit,fov:z.number().finite().min(25).max(60),orbit:z.number().finite().min(0).max(1)});
export type StudioLook=z.infer<typeof StudioLookSchema>;
export const defaultStudioLook=():StudioLook=>({schemaVersion:1,gold:[.86,.68,.43],accent:[.42,.78,.85],background:[.08,.1,.16],light:.7,roughness:.5,fov:36,orbit:1});
