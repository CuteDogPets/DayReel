import { Ionicons } from '@expo/vector-icons';
import { LinearGradient } from 'expo-linear-gradient';
import React, { useEffect, useState } from 'react';
import { Alert, Pressable, ScrollView, StyleSheet, Text, TextInput, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { ClipPlayer } from '../components/ClipPlayer';
import { Button, IconButton, MoodPicker } from '../components/ui';
import { prettyDate, todayKey } from '../dates';
import { getEntry, updateEntryDetails, type Entry } from '../db';
import { pickVideoFromGallery } from '../gallery';
import type { RootScreenProps } from '../navigation';
import { promptFor } from '../prompts';
import { removeDay } from '../storage';
import { colors, fonts, gradients, radius, type } from '../theme';

export function DayScreen({ navigation, route }: RootScreenProps<'Day'>) {
  const { date } = route.params;
  const insets = useSafeAreaInsets();
  const [entry, setEntry] = useState<Entry | null | undefined>(undefined);
  const [mood, setMood] = useState<number | null>(null);
  const [caption, setCaption] = useState('');
  const isToday = date === todayKey();

  useEffect(() => {
    const unsub = navigation.addListener('focus', () => {
      getEntry(date).then((e) => {
        setEntry(e);
        setMood(e?.mood ?? null);
        setCaption(e?.caption ?? '');
      });
    });
    return unsub;
  }, [navigation, date]);

  const dirty = !!entry && (mood !== entry.mood || caption.trim() !== entry.caption);

  const saveDetails = async () => {
    await updateEntryDetails(date, mood, caption.trim());
    setEntry((e) => (e ? { ...e, mood, caption: caption.trim() } : e));
  };

  const replace = async (source: 'camera' | 'gallery') => {
    if (source === 'camera') {
      navigation.navigate('Capture', { date });
    } else {
      const uri = await pickVideoFromGallery();
      if (uri) navigation.navigate('Trim', { date, sourceUri: uri, deleteSource: false });
    }
  };

  const confirmDelete = () => {
    Alert.alert('Delete this day?', 'The clip and notes for this day will be removed from your phone.', [
      { text: 'Cancel', style: 'cancel' },
      {
        text: 'Delete',
        style: 'destructive',
        onPress: async () => {
          await removeDay(date);
          navigation.goBack();
        },
      },
    ]);
  };

  if (entry === undefined) return <View style={styles.screen} />;

  const topBar = (
    <View style={[styles.topBar, { paddingTop: insets.top + 8 }]}>
      <IconButton icon="chevron-back" onPress={() => navigation.goBack()} />
      <View style={styles.datePill}>
        <Text style={styles.datePillText}>{prettyDate(date)}</Text>
      </View>
      {entry ? <IconButton icon="trash-outline" onPress={confirmDelete} /> : <View style={{ width: 44 }} />}
    </View>
  );

  if (!entry) {
    return (
      <View style={styles.screen}>
        <LinearGradient colors={gradients.night} style={StyleSheet.absoluteFill} />
        {topBar}
        <View style={styles.emptyWrap}>
          <View style={styles.emptyIcon}>
            <Ionicons name="videocam-outline" size={34} color={colors.text} />
          </View>
          <Text style={[type.title, { textAlign: 'center', marginTop: 20 }]}>Nothing here yet</Text>
          <Text style={[type.body, { color: colors.muted, textAlign: 'center', marginTop: 8 }]}>
            {isToday ? promptFor(date) : 'Fill in this day with a video from your gallery.'}
          </Text>
          <View style={{ alignSelf: 'stretch', marginTop: 28, gap: 12 }}>
            {isToday && <Button title="Record now" icon="videocam" onPress={() => replace('camera')} />}
            <Button title="Add from gallery" icon="images-outline" variant={isToday ? 'secondary' : 'primary'} onPress={() => replace('gallery')} />
          </View>
        </View>
      </View>
    );
  }

  return (
    <ScrollView style={styles.screen} contentContainerStyle={{ paddingBottom: insets.bottom + 30 }} showsVerticalScrollIndicator={false}>
      <View style={styles.videoWrap}>
        <ClipPlayer key={entry.videoUri} uri={entry.videoUri} poster={entry.thumbUri} style={[StyleSheet.absoluteFill, { borderRadius: 0, aspectRatio: undefined }]} />
        <LinearGradient colors={['rgba(0,0,0,0.55)', 'transparent']} style={styles.topScrim} />
        {topBar}
      </View>

      <View style={styles.sheet}>
        <View style={styles.sheetHandle} />
        <Text style={styles.section}>Mood</Text>
        <MoodPicker value={mood} onChange={setMood} />
        <Text style={styles.section}>Note</Text>
        <TextInput
          value={caption}
          onChangeText={setCaption}
          placeholder="One line about this day"
          placeholderTextColor={colors.muted}
          maxLength={80}
          style={styles.input}
        />
        {dirty && <Button title="Save changes" icon="checkmark" onPress={saveDetails} style={{ marginTop: 14 }} />}

        <Text style={styles.section}>Replace clip</Text>
        <View style={styles.actions}>
          {isToday && (
            <Pressable style={styles.action} onPress={() => replace('camera')}>
              <Ionicons name="videocam-outline" size={22} color={colors.text} />
              <Text style={styles.actionText}>Re-record</Text>
            </Pressable>
          )}
          <Pressable style={styles.action} onPress={() => replace('gallery')}>
            <Ionicons name="images-outline" size={22} color={colors.text} />
            <Text style={styles.actionText}>From gallery</Text>
          </Pressable>
        </View>
      </View>
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  screen: { flex: 1, backgroundColor: colors.bg },
  topBar: { position: 'absolute', left: 16, right: 16, top: 0, flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', zIndex: 2 },
  datePill: { backgroundColor: 'rgba(0,0,0,0.45)', paddingHorizontal: 14, paddingVertical: 8, borderRadius: radius.pill },
  datePillText: { fontFamily: fonts.semibold, color: '#fff', fontSize: 13.5 },
  videoWrap: { height: 500, backgroundColor: '#000' },
  topScrim: { position: 'absolute', left: 0, right: 0, top: 0, height: 140 },
  sheet: { marginTop: -26, backgroundColor: colors.bg, borderTopLeftRadius: 30, borderTopRightRadius: 30, paddingHorizontal: 20, paddingTop: 10 },
  sheetHandle: { width: 40, height: 5, borderRadius: 3, backgroundColor: colors.surface3, alignSelf: 'center', marginBottom: 6 },
  section: { ...type.overline, marginTop: 22, marginBottom: 10 },
  input: {
    backgroundColor: colors.surface,
    borderWidth: 1,
    borderColor: colors.stroke,
    color: colors.text,
    borderRadius: radius.md,
    paddingHorizontal: 16,
    paddingVertical: 15,
    fontSize: 15,
    fontFamily: fonts.medium,
  },
  actions: { flexDirection: 'row', gap: 12 },
  action: {
    flex: 1,
    alignItems: 'center',
    paddingVertical: 18,
    borderRadius: radius.lg,
    backgroundColor: colors.surface,
    borderWidth: 1,
    borderColor: colors.stroke,
    gap: 8,
  },
  actionText: { fontFamily: fonts.semibold, color: colors.text, fontSize: 14 },
  emptyWrap: { flex: 1, justifyContent: 'center', alignItems: 'center', paddingHorizontal: 28 },
  emptyIcon: { width: 84, height: 84, borderRadius: 28, backgroundColor: 'rgba(255,255,255,0.08)', alignItems: 'center', justifyContent: 'center' },
});
