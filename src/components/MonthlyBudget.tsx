import React, { useState } from 'react';
import { Text, TextInput, TouchableOpacity, View } from 'react-native';
import apiClient from '../api/client';
import type { ChargingDashboard } from '../services/ChargingRecordsService';

const rm = (cents: number) => 'RM ' + (cents / 100).toFixed(2);

export function budgetCents(input: string) {
  if (!/^\d{1,6}(\.\d{1,2})?$/.test(input.trim())) return null;
  const [whole, fraction = ''] = input.trim().split('.');
  return Number(whole) * 100 + Number(fraction.padEnd(2, '0')) || null;
}

export default function MonthlyBudget({ data, refresh }: {
  data: NonNullable<ChargingDashboard['monthly_budget']>; refresh: () => void;
}) {
  const [draft, setDraft] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState('');
  const { spent_cents: spent, limit_cents: limit } = data;
  const fraction = limit ? spent / limit : 0;
  const color = fraction >= 1 ? '#B02924' : fraction >= 0.8 ? '#925200' : '#226532';
  async function save() {
    if (saving || draft === null) return;
    const cents = budgetCents(draft);
    if (!cents) return setError('Enter RM 0.01 to RM 999,999.99 with up to two decimal places.');
    setSaving(true);
    setError('');
    try {
      await apiClient.put('/charging/budget', { limit_cents: cents });
      setDraft(null);
      refresh();
    } catch {
      setError('Could not confirm the saved limit. Refresh Home before trying again.');
    } finally { setSaving(false); }
  }
  return <View className="rounded-2xl bg-white border border-gray-200 p-4 mb-5" style={{ gap: 9 }}>
    <Text className="font-bold text-lg">Monthly charging budget</Text>
    <Text className="text-gray-600">{data.month} · Malaysia time</Text>
    <Text style={{ fontWeight: '700', fontSize: 21, color }}>{rm(spent)}{limit ? ' of ' + rm(limit) : ' spent'}</Text>
    {!!limit && <>
      <View accessibilityRole="progressbar" accessibilityLabel="Budget used"
        accessibilityValue={{ min: 0, max: 100, now: Math.min(100, Math.round(fraction * 100)) }}
        style={{ height: 9, borderRadius: 5, backgroundColor: '#E5E7EB' }}>
        <View style={{ height: 9, borderRadius: 5, width: `${Math.min(100, fraction * 100)}%`, backgroundColor: color }} />
      </View>
      <Text accessibilityLiveRegion="polite" style={{ color, fontWeight: '600' }}>
        {spent > limit ? rm(spent - limit) + ' over budget' : spent === limit ? 'Monthly limit reached' :
          (fraction >= 0.8 ? 'Approaching limit · ' : '') + rm(limit - spent) + ' remaining'}
      </Text>
    </>}
    <Text className="text-sm text-gray-600">Includes unpaid final bills. Spending resets on the first of each month.</Text>
    {data.missing > 0 && <Text className="text-amber-800">Partial total · {data.missing} missing or pending bills.</Text>}
    {draft === null ? <TouchableOpacity accessibilityRole="button" className="py-2"
      onPress={() => setDraft(limit ? (limit / 100).toFixed(2) : '')}>
      <Text className="font-semibold text-[#25632B]">{limit ? 'Edit monthly limit' : 'Set monthly limit'}</Text>
    </TouchableOpacity> : <>
      <TextInput accessibilityLabel="Monthly limit in RM" keyboardType="decimal-pad" editable={!saving}
        value={draft} onChangeText={setDraft} placeholder="Monthly limit in RM" className="border border-gray-400 rounded-xl px-3 py-3" />
      {!!error && <Text className="text-red-800">{error}</Text>}
      <View className="flex-row items-center" style={{ gap: 20 }}>
        <TouchableOpacity accessibilityRole="button" disabled={saving} onPress={save} className="bg-[#25632B] rounded-xl px-5 py-3">
          <Text className="font-semibold text-white">{saving ? 'Saving…' : 'Save limit'}</Text>
        </TouchableOpacity>
        <TouchableOpacity accessibilityRole="button" disabled={saving} onPress={() => { setDraft(null); setError(''); }}>
          <Text>Cancel</Text>
        </TouchableOpacity>
      </View>
    </>}
  </View>;
}
