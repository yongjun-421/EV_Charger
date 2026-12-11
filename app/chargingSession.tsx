// Compatibility for old links. Ongoing charging now lives on Home.
import React from 'react';
import { Redirect } from 'expo-router';
export default function ChargingSessionRedirect() { return <Redirect href="/(tabs)" />; }
