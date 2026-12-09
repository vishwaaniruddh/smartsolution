import React from 'react';
import { Redirect } from 'expo-router';

export default function NotFoundFallback() {
  return <Redirect href="/" />;
}
