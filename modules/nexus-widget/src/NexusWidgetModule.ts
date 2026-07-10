import { NativeModule, requireNativeModule } from "expo";

declare class NexusWidgetModule extends NativeModule {
  updateWidget(payload: string): Promise<void>;
}

export default requireNativeModule<NexusWidgetModule>("NexusWidget");
