import React, { useCallback, useEffect, useRef, useState } from 'react';
import { ActivityIndicator, Alert, ScrollView, StyleSheet, Text, TouchableOpacity, View } from 'react-native';
import { Stack, router, useFocusEffect, useLocalSearchParams } from 'expo-router';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { DemoSession, DemoBillResult, getDemoSession, getDemoBill, payDemoBill, sessionError, isBillPaid } from '~/services/RoamingSessionService';
import { useAuth } from '~/context/AuthContext';
import { getWalletBalance, WalletBalance } from '~/services/WalletPaymentService';

const labels: Record<DemoSession['status'], string> = {
  pending_start: 'Waiting for charging to start', active: 'Charging', pending_stop: 'Waiting for charging to stop',
  completed: 'Completed', failed: 'Did not start',
};
const terminal = (s: DemoSession) => ['completed', 'failed'].includes(s.status);
export default function ChargingSession() {
  const { token } = useAuth();
  return token ? <ChargingSessionContent key={token} /> : <Text>Please sign in to view charging details.</Text>;
}
function ChargingSessionContent() {
  const params = useLocalSearchParams<{ id?: string }>();
  const [id, setId] = useState(typeof params.id === 'string' ? params.id : '');
  useEffect(() => { if (typeof params.id === 'string' && params.id) setId(params.id); }, [params.id]);
  const [session, setSession] = useState<DemoSession | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [revision, setRevision] = useState(0);
  const [bill, setBill] = useState<DemoBillResult | null>(null);
  const [billError, setBillError] = useState('');
  const [paying, setPaying] = useState(false);
  const [wallet, setWallet] = useState<WalletBalance | null>(null);
  const [walletError, setWalletError] = useState('');
  const paymentBusy = useRef(false);
  const focused = useRef(false);
  const epoch = useRef(0);
  const insets = useSafeAreaInsets();
  useFocusEffect(useCallback(() => {
    let alive = true; let timer: ReturnType<typeof setTimeout> | undefined;
    focused.current = true;
    const version = ++epoch.current;
    setLoading(true); setError(''); setSession(null); setBill(null); setBillError('');
    setWallet(null); setWalletError('');
    void getWalletBalance().then(value => { if (alive) setWallet(value); })
      .catch(() => { if (alive) setWalletError('Could not load your wallet. Refresh before paying.'); });
    let billAttempts = 0;
    const poll = async () => {
      let finished = false;
      let pollDelay = 5000;
      try {
        const next = await getDemoSession(id);
        if (!alive) return;
        setSession(next); setError('');
        if (next.status === 'pending_stop') pollDelay = 1000;
        finished = terminal(next);
        // This screen is checkout, not another ongoing-session screen.
        if (next.status === 'active' || next.status === 'pending_start') finished = true;
        if (next.status === 'completed') {
          billAttempts++;
          try {
            const result = await getDemoBill(id);
            if (!alive) return;
            setBill(result); setBillError('');
            // Bounded polling: leave a manual refresh available if the CDR is delayed.
            finished = result.status !== 'pending' || billAttempts >= 6;
          } catch { if (alive) setBillError('Could not load the final bill. Refresh the bill to try again.'); }
        }
      } catch (e) { if (alive) setError(sessionError(e)); }
      finally {
        if (alive) { setLoading(false); if (!finished) timer = setTimeout(poll, pollDelay); }
      }
    };
    const load = async () => {
      if (id && alive) await poll();
      else if (alive) { setError('Choose a completed session from Session History.'); setLoading(false); }
    };
    void load();
    return () => { alive = false; focused.current = false; if (epoch.current === version) ++epoch.current; if (timer) clearTimeout(timer); };
  }, [id, revision]));
  const confirmPayment = () => {
    if (!session || bill?.status !== 'ready' || isBillPaid(bill.data) || paymentBusy.current || !wallet || wallet.status !== 'active') return;
    const version = epoch.current;
    const sessionId = session.id;
    const { record_id: recordId, total } = bill.data;
    if (wallet.balance + 0.00001 < total) { setBillError('Insufficient wallet balance. Top up, then return to this bill.'); return; }
    Alert.alert('Confirm wallet payment', `Pay RM ${total.toFixed(2)} from your test wallet? This amount will be deducted from your wallet balance.`, [
      { text: 'Cancel', style: 'cancel' },
      { text: 'Confirm payment', onPress: async () => {
        if (!focused.current || epoch.current !== version || paymentBusy.current) return;
        paymentBusy.current = true;
        setPaying(true);
        setBillError('');
        try {
          const result = await payDemoBill(sessionId, recordId);
          if (focused.current && epoch.current === version) {
            setBill(current => current?.status === 'ready' && current.data.record_id === recordId ? result : current);
            void getWalletBalance().then(value => { if (focused.current && epoch.current === version) setWallet(value); }).catch(() => {});
          }
        } catch (e) {
          if (focused.current && epoch.current === version) setBillError(sessionError(e));
        } finally {
          paymentBusy.current = false;
          if (focused.current) setPaying(false);
        }
      } },
    ]);
  };
  return <ScrollView style={styles.page} contentContainerStyle={{ padding: 20, paddingBottom: insets.bottom + 30, gap: 16 }}>
    <Stack.Screen options={{ title: 'Charging checkout' }} />
    <Text style={styles.notice}>Simulated charging. Payment deducts your test wallet balance; no real money is charged.</Text>
    {!!error && !session && <Text style={styles.notice}>{error} Saved readings may be out of date.</Text>}
    <TouchableOpacity accessibilityRole="button" disabled={paying} style={styles.button} onPress={() => setRevision(n => n + 1)}><Text>Refresh bill</Text></TouchableOpacity>
    {loading && <ActivityIndicator color="#388E3C" />}
    {session && <>
      <View style={styles.card}>
        <Text style={styles.title}>{session.station}</Text>
        <Text>{session.connector}</Text>
        {!!session.vehicle && <Text>{session.vehicle} · {session.license_plate}</Text>}
        <Text style={styles.status}>{labels[session.status]}</Text>
        {!!session.warning && <Text style={styles.notice}>{session.warning}</Text>}
        {!!error && <Text style={styles.notice}>{error}</Text>}
        <Text>Energy delivered: {session.kwh === null ? '—' : `${session.kwh.toFixed(3)} kWh`}</Text>
        {session.status === 'pending_stop' && <Text>Waiting for the provider to confirm stopping. The final bill will appear here.</Text>}
        {['active', 'pending_start'].includes(session.status) && <Text>Charging is still open. Use Home to check its status and stop charging.</Text>}
      </View>
      {!terminal(session) && <TouchableOpacity accessibilityRole="button" style={styles.button}
        onPress={() => router.replace('/(tabs)')}>
        <Text style={styles.status}>Back to Home</Text>
      </TouchableOpacity>}
      {session.status === 'completed' && <View style={styles.card}>
        <Text style={styles.title}>Final bill</Text>
        {!!billError && <Text style={styles.notice}>{billError}</Text>}
        {!bill && !billError && <Text>Loading the provider’s final charging record…</Text>}
        {bill && bill.status !== 'ready' && <Text style={styles.notice}>{bill.message}</Text>}
        {bill?.status === 'ready' && <>
          {bill.data.lines.map((line, i) => <View key={i} style={styles.billLine}>
            <Text style={styles.status}>{line.type === 'ENERGY' ? 'Energy' : line.type === 'TIME' ? 'Charging time' : 'Session fee'}</Text>
            <Text>{line.billed_quantity.toFixed(line.type === 'FLAT' ? 0 : 4)} {line.unit} × RM {line.unit_price.toFixed(2)} = RM {line.subtotal.toFixed(2)}</Text>
            {line.billed_quantity > line.quantity && <Text>Rounded up to the provider’s billing increment.</Text>}
            <Text>Tax {line.vat_percent}%: RM {line.tax.toFixed(2)}</Text>
            {line.type !== 'FLAT' && <Text>{new Date(line.start).toLocaleTimeString()} – {new Date(line.end).toLocaleTimeString()}</Text>}
          </View>)}
          <Text>Subtotal: RM {bill.data.subtotal.toFixed(2)}</Text>
          <Text>Tax: RM {bill.data.tax.toFixed(2)}</Text>
          <Text style={styles.title}>Total: RM {bill.data.total.toFixed(2)}</Text>
          {isBillPaid(bill.data) && <>
            <Text accessibilityLiveRegion="polite" style={styles.status}>{bill.data.payment?.method === 'wallet' ? 'Paid with wallet' : 'Previous demo payment confirmed'}</Text>
            {bill.data.payment?.reference && <Text selectable>Payment reference: {bill.data.payment.reference}</Text>}
            {bill.data.payment?.paid_at && <Text>Paid: {new Date(bill.data.payment.paid_at).toLocaleString()}</Text>}
            {bill.data.payment?.method !== 'wallet' && <Text>This historical demo confirmation did not deduct wallet funds.</Text>}
            <TouchableOpacity accessibilityRole="button" style={styles.pay}
              onPress={() => router.replace('/(tabs)')}>
              <Text style={styles.payText}>Back to Home</Text>
            </TouchableOpacity>
          </>}
          {!isBillPaid(bill.data) && <>
            <Text>{wallet ? `Wallet balance: MYR ${wallet.balance.toFixed(2)}` : walletError || 'Loading wallet balance…'}</Text>
            {wallet && wallet.status !== 'active' && <Text style={styles.notice}>Your wallet is not active.</Text>}
            <TouchableOpacity accessibilityRole="button" disabled={paying || !wallet || wallet.status !== 'active'} style={styles.pay} onPress={confirmPayment}>
              <Text style={styles.payText}>{paying ? 'Confirming…' : 'Pay with wallet'}</Text>
            </TouchableOpacity>
            <TouchableOpacity accessibilityRole="button" disabled={paying} style={styles.button} onPress={() => router.push('/topup')}><Text>Top up wallet</Text></TouchableOpacity>
          </>}
          <Text selectable>Charging record: {bill.data.record_id}</Text>
        </>}
      </View>}
    </>}
    <TouchableOpacity accessibilityRole="button" disabled={paying} style={styles.button} onPress={() => router.replace('/session_history')}>
      <Text style={styles.status}>Session History</Text>
    </TouchableOpacity>
  </ScrollView>;
}
const styles = StyleSheet.create({
  page: { flex: 1, backgroundColor: '#F7F9F7' }, title: { fontSize: 20, fontWeight: '700', color: '#212121' },
  status: { fontSize: 17, fontWeight: '600', color: '#25632B' },
  notice: { backgroundColor: '#FFF6DD', color: '#8A4B00', padding: 12, borderRadius: 8, lineHeight: 22 },
  card: { backgroundColor: 'white', borderWidth: 1, borderColor: '#DDD', padding: 16, borderRadius: 12, gap: 10 },
  billLine: { gap: 5, paddingVertical: 10, borderBottomWidth: 1, borderBottomColor: '#EEE' },
  button: { backgroundColor: '#E8F5E9', padding: 14, borderRadius: 10, alignItems: 'center' },
  pay: { backgroundColor: '#25632B', padding: 14, borderRadius: 10, alignItems: 'center' },
  payText: { color: 'white', fontWeight: '700' },
});
