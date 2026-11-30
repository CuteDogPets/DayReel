import type { NavigatorScreenParams } from '@react-navigation/native';
import type { NativeStackScreenProps } from '@react-navigation/native-stack';
import type { DayKey } from './dates';

export type TabParamList = {
  Today: undefined;
  Calendar: undefined;
  Montage: undefined;
  Settings: undefined;
};

export type RootStackParamList = {
  Tabs: NavigatorScreenParams<TabParamList> | undefined;
  Capture: { date: DayKey };
  Trim: { date: DayKey; sourceUri: string; deleteSource: boolean };
  Day: { date: DayKey };
};

export type RootScreenProps<T extends keyof RootStackParamList> = NativeStackScreenProps<RootStackParamList, T>;
