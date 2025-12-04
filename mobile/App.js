import React from 'react';
import { NavigationContainer } from '@react-navigation/native';
import { createNativeStackNavigator } from '@react-navigation/native-stack';
import LoginScreen from './src/screens/LoginScreen';
import RegistrationScreen from './src/screens/RegistrationScreen';
import WaitingVerificationScreen from './src/screens/WaitingVerificationScreen';
import StockScreen from './src/screens/StockScreen';
import IssuanceConfirmationScreen from './src/screens/IssuanceConfirmationScreen';
import SalesScreen from './src/screens/SalesScreen';

import SalesDashboardScreen from './src/screens/SalesDashboardScreen';

const Stack = createNativeStackNavigator();

export default function App() {
  return (
    <NavigationContainer>
      <Stack.Navigator initialRouteName="Login">
        <Stack.Screen name="Login" component={LoginScreen} options={{ headerShown: false }} />
        <Stack.Screen name="Registration" component={RegistrationScreen} options={{ headerShown: false }} />
        <Stack.Screen name="WaitingVerification" component={WaitingVerificationScreen} options={{ headerShown: false, gestureEnabled: false }} />
        <Stack.Screen name="Stock" component={StockScreen} options={{ headerShown: false }} />
        <Stack.Screen name="IssuanceConfirmation" component={IssuanceConfirmationScreen} options={{ title: 'Confirm Collection' }} />
        <Stack.Screen name="SalesDashboard" component={SalesDashboardScreen} options={{ headerShown: false }} />
        <Stack.Screen name="Sales" component={SalesScreen} options={{ headerShown: false }} />
      </Stack.Navigator>
    </NavigationContainer>
  );
}
