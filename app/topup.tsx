import React, { useEffect, useRef, useState } from 'react';
import { ActivityIndicator, ScrollView, StyleSheet, Text, TextInput, TouchableOpacity } from 'react-native';
import { Stack, router, useNavigation } from 'expo-router';
import { usePreventRemove } from '@react-navigation/native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { useAuth } from '~/context/AuthContext';
import { useWalletTopUp } from '~/viewModels/useWalletTopUp';

export default function TopUp() {
  const { user, token } = useAuth();
  return token && user?.id ? <TopUpContent key={token} memberId={Number(user.id)} /> : <Text>Please sign in to top up your wallet.</Text>;
}
function TopUpContent({ memberId }: { memberId: number }) {
  const [amount, setAmount] = useState('20');
  const topUp = useWalletTopUp(memberId);
  useEffect(() => {
    if (topUp.receipt?.status === 'succeeded') setAmount('0');
  }, [topUp.receipt?.id]);
  const insets = useSafeAreaInsets();
  const navigation = useNavigation();
  const [leaving, setLeaving] = useState(false);
  const exitBusy = useRef(false), mounted = useRef(true);
  useEffect(() => { mounted.current = true; return () => { mounted.current = false; }; }, []);
  // Header Back, Android Back and the page button share the same cancellation.
  usePreventRemove(true, ({ data }) => {
    if (exitBusy.current || topUp.busy || topUp.loading) return;
    exitBusy.current = true; setLeaving(true);
    void topUp.cancelBeforeLeaving().then(allowed => {
      if (allowed && mounted.current) navigation.dispatch(data.action);
    }).finally(() => {
      exitBusy.current = false;
      if (mounted.current) setLeaving(false);
    });
  });
  return <ScrollView style={styles.page} contentContainerStyle={{ padding: 22, paddingBottom: insets.bottom + 30, gap: 18 }}>
    <Stack.Screen options={{ title: 'Top up wallet' }} />
    <Text style={styles.title}>Add to your wallet</Text>
    {topUp.loading && <ActivityIndicator color="#25632B" />}
    {!!topUp.error && <Text accessibilityLiveRegion="polite" style={styles.notice}>{topUp.error}</Text>}
    {!!topUp.notice && <Text accessibilityLiveRegion="polite">{topUp.notice}</Text>}
    {!topUp.loading && !topUp.ready && <TouchableOpacity accessibilityRole="button" style={styles.button} onPress={topUp.reload}><Text>Retry loading wallet payments</Text></TouchableOpacity>}
    {topUp.pending ? <Text style={styles.title}>Unfinished top-up: RM {topUp.pending.amount.toFixed(2)}</Text> : <>
      <Text>Amount (MYR)</Text>
      <TextInput accessibilityLabel="Top-up amount in MYR" editable={!topUp.busy && !topUp.loading} value={amount} onChangeText={setAmount}
        keyboardType="decimal-pad" maxLength={7} style={styles.input} />
      <Text>Minimum RM10 · Maximum RM1,000</Text>
    </>}
    <TouchableOpacity accessibilityRole="button" disabled={topUp.busy || topUp.loading || !topUp.ready || leaving} style={[styles.pay, (topUp.busy || topUp.loading || !topUp.ready || leaving) && styles.disabled]}
      onPress={() => topUp.pay(Number(amount))}>
      <Text style={styles.payText}>{topUp.busy ? 'Checking payment…' : topUp.pending ? 'Continue top-up' : 'Pay with card'}</Text>
    </TouchableOpacity>
    <Text>Choose a saved card or enter a new card on the payment screen.</Text>
    {topUp.receipt && <>
      <Text style={styles.title}>RM {topUp.receipt.amount.toFixed(2)} added</Text>
      <Text selectable>Payment reference: {topUp.receipt.reference}</Text>
      <Text>Verified: {new Date(topUp.receipt.verified_at!).toLocaleString()}</Text>
    </>}
    <TouchableOpacity accessibilityRole="button" style={styles.button} disabled={topUp.busy || topUp.loading || leaving}
      onPress={() => navigation.canGoBack() ? router.back() : router.replace('/wallet')}><Text>{leaving ? 'Cancelling top-up…' : 'Back'}</Text></TouchableOpacity>
  </ScrollView>;
}
const styles = StyleSheet.create({
  page: { flex: 1, backgroundColor: '#F7F9F7' }, title: { fontSize: 23, fontWeight: '700', color: '#25632B' },
  notice: { padding: 14, borderRadius: 10, backgroundColor: '#FFF6DD', color: '#8A4B00', lineHeight: 22 },
  input: { backgroundColor: 'white', padding: 16, borderWidth: 1, borderColor: '#CCC', borderRadius: 10, fontSize: 26 },
  pay: { padding: 16, borderRadius: 10, backgroundColor: '#25632B', alignItems: 'center' },
  payText: { color: 'white', fontWeight: '700', fontSize: 17 }, disabled: { opacity: 0.5 },
  button: { padding: 16, backgroundColor: '#E8F5E9', borderRadius: 10, alignItems: 'center' },
});
