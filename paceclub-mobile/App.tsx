import { useEffect, useState } from 'react';
import { Image, StyleSheet, Text, View, useWindowDimensions } from 'react-native';
import { Button, Screen, ui } from './src/components/ActivityUI';
import { TopBar } from './src/components/Navigation';
import { Skeleton } from './src/components/Skeleton';
import { Brand, colors } from './src/components/theme';
import * as ImagePicker from 'expo-image-picker';
import { File } from 'expo-file-system';
import { randomUUID } from 'expo-crypto';
import { Link, usePathname } from 'expo-router';
import { useAuth } from './src/providers/AuthProvider';
import { useRecorder } from './src/providers/RecorderProvider';
import { supabase } from './lib/supabase';
import { disablePush } from './src/full/push';
import { socialLogin } from './lib/oauth';

type Profile = { id: string; display_name: string; avatar_path: string | null; clan_id: number | null; is_active: boolean };
const clans: Record<number, string> = { 1: 'Virtus', 2: 'Sapientia', 3: 'Constantia', 4: 'Libertas' };
const imageExtensions: Record<string, string> = { 'image/jpeg': 'jpg', 'image/png': 'png', 'image/webp': 'webp' };

function AccountScreen() {
  const { session, ready } = useAuth();
  const recorder = useRecorder();
  const pathname = usePathname();
  const { width } = useWindowDimensions();
  const [profileRecord, setProfile] = useState<Profile | null>(null);
  const [avatarRecord, setAvatar] = useState<{ path: string; url: string } | null>(null);
  const [busy, setBusy] = useState(false);
  const [message, setMessage] = useState('');
  const userId = session?.user.id;
  const profile = profileRecord?.id === userId ? profileRecord : null;
  const avatar = profile?.is_active && avatarRecord?.path === profile.avatar_path ? avatarRecord?.url : null;

  useEffect(() => {
    let live = true;
    if (!userId) return;
    void supabase.from('profiles').select('id, display_name, avatar_path, clan_id, is_active').eq('id', userId).single()
      .then(({ data, error }) => {
        if (live) {
          if (error) setMessage(`Profile could not load: ${error.message}. Check the original SQL setup.`);
          else setProfile(data as Profile);
        }
      });
    return () => { live = false; };
  }, [userId]);

  useEffect(() => {
    let live = true;
    const path = profile?.avatar_path;
    if (!path || !profile?.is_active) return;
    async function refresh() {
      const { data, error } = await supabase.storage.from('avatars').createSignedUrl(path!, 300);
      if (live) { setAvatar(data ? { path: path!, url: data.signedUrl } : null); if (error) setMessage(error.message); }
    }
    void refresh();
    const timer = setInterval(() => void refresh(), 240_000);
    return () => { live = false; clearInterval(timer); };
  }, [profile?.avatar_path, profile?.is_active]);

  async function login(provider: 'google' | 'facebook') {
    setBusy(true); setMessage('');
    try { if (!await socialLogin(provider)) setMessage('Sign-in cancelled.'); }
    catch (error) { setMessage(error instanceof Error ? error.message : 'Sign-in failed.'); }
    finally { setBusy(false); }
  }
  async function logout() {
    setBusy(true); setMessage('');
    try { await recorder.pause('Paused when you signed out.'); if(userId) await disablePush(userId); const { error } = await supabase.auth.signOut(); if (error) throw error; }
    catch (error) { setMessage(error instanceof Error ? error.message : 'Sign-out failed.'); }
    finally { setBusy(false); }
  }
  async function uploadAvatar() {
    if (!profile) return;
    setBusy(true); setMessage('');
    try {
      const picked = await ImagePicker.launchImageLibraryAsync({ mediaTypes: ['images'], allowsEditing: true, aspect: [1, 1], quality: 0.7 });
      if (picked.canceled) return;
      const asset = picked.assets[0];
      const file = new File(asset.uri);
      const contentType = asset.mimeType || file.type;
      const extension = imageExtensions[contentType];
      if (!extension) throw new Error('Choose a JPG, PNG, or WebP picture.');
      if (file.size > 2 * 1024 * 1024) throw new Error('Choose a smaller picture (under 2 MiB).');
      const bytes = await file.arrayBuffer();
      const newPath = `${profile.id}/${randomUUID()}.${extension}`;
      const { error: uploadError } = await supabase.storage.from('avatars').upload(newPath, bytes, { contentType, upsert: false });
      if (uploadError) throw uploadError;
      const { error: saveError } = await supabase.from('profiles').update({ avatar_path: newPath }).eq('id', profile.id).select('id').single();
      if (saveError) { await supabase.storage.from('avatars').remove([newPath]); throw saveError; }
      setProfile({ ...profile, avatar_path: newPath }); setMessage('Profile picture saved.');
    } catch (error) { setMessage(error instanceof Error ? error.message : 'Upload failed.'); }
    finally { setBusy(false); }
  }

  return (
    <Screen full header={pathname === "/account" ? <TopBar section="account" /> : undefined}>
      {pathname !== "/account" && <View style={styles.header}><Brand /></View>}
      {!session && (
        <View style={styles.hero}>
          <Text style={ui.eyebrow}>A LITTLE MOVEMENT. A LITTLE MORE YOU.</Text>
          <Text accessibilityRole="header" style={[ui.title, styles.title, { fontSize: Math.min(50, width * 0.112) }]}>
            Your pace.{"\n"}Your route.
          </Text>
          <Text style={[ui.text, styles.intro]}>Record walks, runs and rides on your phone. Review your route before you share.</Text>
          <View style={styles.principles}>
            {["Record offline", "Save your route", "Share by choice"].map(label => (
              <Text key={label} style={styles.tag}>{label}</Text>
            ))}
          </View>
        </View>
      )}
      <View style={[ui.card, styles.account]}>
        {!ready ? <Skeleton kind="profile" label="Loading account" /> : !session ? (
          <>
            <Text style={ui.heading}>Welcome to PaceClub</Text>
            <Text style={ui.text}>Use your account to get started.</Text>
            <Button disabled={busy} onPress={() => void login('google')}>Continue with Google</Button>
            {process.env.EXPO_PUBLIC_ENABLE_FACEBOOK === 'true' && (
              <Button disabled={busy} secondary onPress={() => void login('facebook')}>Continue with Facebook</Button>
            )}
          </>
        ) : (
          <>
            {profile ? (
              <>
                {avatar ? <Image source={{ uri: avatar }} style={styles.avatar} /> : (
                  <View style={styles.avatar}><Text style={ui.number}>{profile.display_name.slice(0, 1).toUpperCase()}</Text></View>
                )}
                <Text style={ui.heading}>Hello, {profile.display_name}</Text>
                <Text style={ui.text}>{session.user.email}</Text>
                <Text style={styles.tag}>{profile.clan_id ? clans[profile.clan_id] : 'Choose your clan during setup'}</Text>
                {profile.is_active ? (
                  <Button disabled={busy} onPress={() => void uploadAvatar()}>Choose a profile picture</Button>
                ) : <Text style={ui.text}>Your account is inactive. Contact your project administrator.</Text>}
              </>
            ) : !message && <Skeleton kind="profile" label="Loading profile" />}
            {(!profile || profile.is_active) && (
              <View>
                <Link href="/record" style={ui.link}>Record an activity →</Link>
                <Link href="/activities" style={ui.link}>Saved activities & uploads</Link>
              </View>
            )}
            <Button disabled={busy} secondary onPress={() => void logout()}>Sign out</Button>
          </>
        )}
        {busy && <Skeleton kind="line" label="Updating account" />}
        {!!message && <Text accessibilityLiveRegion="polite" style={ui.note}>{message}</Text>}
      </View>
      <Text style={[ui.caption, styles.footer]}>Virtus · Sapientia · Constantia · Libertas</Text>
    </Screen>
  );
}
export default AccountScreen;

const styles = StyleSheet.create({
  header: { paddingVertical: 12 },
  hero: { gap: 16, paddingVertical: 10 },
  title: { letterSpacing: -1.9 },
  intro: { fontSize: 16, lineHeight: 24 },
  principles: { flexDirection: 'row', flexWrap: 'wrap', gap: 7, marginTop: 4 },
  tag: {
    color: colors.ink, backgroundColor: colors.light, borderColor: colors.border,
    borderWidth: 1, borderRadius: 8, paddingHorizontal: 10, paddingVertical: 8,
    fontSize: 11, overflow: 'hidden', alignSelf: 'flex-start',
  },
  account: { padding: 22 },
  avatar: {
    width: 88, height: 88, borderRadius: 44, backgroundColor: colors.surface,
    alignItems: 'center', justifyContent: 'center',
  },
  footer: { marginTop: 12, borderTopWidth: 1, borderColor: colors.border, paddingTop: 20 },
});
