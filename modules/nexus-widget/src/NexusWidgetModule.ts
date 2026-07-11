import { requireNativeModule } from "expo-modules-core";
type NativeNexusWidget = { updateWidget(payload: string): Promise<void>; consumeActions(): Promise<string> };
export default requireNativeModule<NativeNexusWidget>("NexusWidget");
