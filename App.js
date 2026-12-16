import React, { useEffect, useMemo, useState } from 'react';
import { ActivityIndicator, Alert, Pressable, StyleSheet, Text, View } from 'react-native';
import { NavigationContainer } from '@react-navigation/native';
import { createNativeStackNavigator } from '@react-navigation/native-stack';
import * as SecureStore from 'expo-secure-store';
import { AuthContext } from './src/auth';
import { api } from './src/api';
import { BrandTitle } from './src/components/UI';
import { colors } from './src/theme';
import AdminDashboardScreen from './src/screens/AdminDashboard';
import BusinessDetailScreen from './src/screens/BusinessDetailScreen';
import BusinessFormScreen from './src/screens/BusinessFormScreen';
import BusinessListScreen from './src/screens/BusinessListScreen';
import DashboardScreen from './src/screens/DashboardScreen';
import LoginScreen from './src/screens/LoginScreen';
import PetDetailScreen from './src/screens/PetDetailScreen';
import PetFormScreen from './src/screens/PetFormScreen';
import PetListScreen from './src/screens/PetListScreen';
import ProfileFormScreen from './src/screens/ProfileFormScreen';
import RegisterScreen from './src/screens/RegisterScreen';

const Stack = createNativeStackNavigator();

export default function App() {
  const [token, setToken] = useState(null);
  const [user, setUser] = useState(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    let active = true;

    async function restoreSession() {
      try {
        const savedToken = await SecureStore.getItemAsync('sanctum_token');
        if (savedToken) {
          try {
            const response = await api.get('/user', savedToken);
            if (active) {
              setToken(savedToken);
              setUser(response.data);
            }
          } catch (error) {
            if (error.status === 401) {
              await SecureStore.deleteItemAsync('sanctum_token');
            } else {
              if (active) setToken(savedToken);
              throw error;
            }
          }
        }
      } catch (error) {
        console.warn('Could not restore the saved API session:', error.message);
      } finally {
        if (active) setLoading(false);
      }
    }

    restoreSession();
    return () => {
      active = false;
    };
  }, []);

  async function saveSession(response) {
    if (!response?.token || !response?.user) {
      throw new Error('The API response did not include a login token and user. Check the Laravel API response.');
    }

    await SecureStore.setItemAsync('sanctum_token', response.token);
    setToken(response.token);
    setUser(response.user);
  }

  async function signIn(username, password) {
    await saveSession(await api.post('/login', { username, password }));
  }

  async function signUp(values) {
    await saveSession(await api.post('/register', values));
  }

  async function signOut() {
    try {
      if (token) await api.post('/logout', {}, token);
    } finally {
      await SecureStore.deleteItemAsync('sanctum_token');
      setToken(null);
      setUser(null);
    }
  }

  const authValue = useMemo(() => ({ token, user, signIn, signUp, signOut }), [token, user]);

  if (loading) {
    return (
      <View style={styles.loading}>
        <ActivityIndicator size="large" color={colors.green} />
      </View>
    );
  }

  return (
    <AuthContext.Provider value={authValue}>
      <NavigationContainer>
        <Stack.Navigator
          screenOptions={{
            headerTitle: () => <BrandTitle />,
            headerStyle: { backgroundColor: colors.surface },
            headerTintColor: colors.greenDark,
            headerShadowVisible: true,
            headerBackTitle: 'Back',
            headerRight: token ? () => (
              <Pressable
                accessibilityRole="button"
                hitSlop={10}
                onPress={async () => {
                  try {
                    await signOut();
                  } catch (error) {
                    Alert.alert('Logout issue', error.message);
                  }
                }}
              >
                <Text style={styles.logout}>Logout</Text>
              </Pressable>
            ) : undefined,
          }}
        >
          {token ? (
            user?.role === 'admin' ? (
              <Stack.Screen
                name="AdminDashboard"
                component={AdminDashboardScreen}
                options={{ title: 'Admin Dashboard' }}
              />
            ) : (
              <>
                <Stack.Screen name="Home" component={DashboardScreen} options={{ title: 'Dashboard' }} />
                <Stack.Screen name="Pets" component={PetListScreen} options={{ title: 'Pets' }} />
                <Stack.Screen name="PetDetail" component={PetDetailScreen} options={{ title: 'Pet details' }} />
                <Stack.Screen name="PetForm" component={PetFormScreen} options={{ title: 'Pet' }} />
                <Stack.Screen name="ProfileForm" component={ProfileFormScreen} options={{ title: 'Profile' }} />
                <Stack.Screen name="Businesses" component={BusinessListScreen} options={{ title: 'Business' }} />
                <Stack.Screen name="BusinessDetail" component={BusinessDetailScreen} options={{ title: 'Business details' }} />
                <Stack.Screen name="BusinessForm" component={BusinessFormScreen} options={{ title: 'Business' }} />
              </>
            )
          ) : (
            <>
              <Stack.Screen name="Login" component={LoginScreen} options={{ title: 'Log In' }} />
              <Stack.Screen name="Register" component={RegisterScreen} options={{ title: 'Register' }} />
            </>
          )}
        </Stack.Navigator>
      </NavigationContainer>
    </AuthContext.Provider>
  );
}

const styles = StyleSheet.create({
  loading: { flex: 1, alignItems: 'center', justifyContent: 'center', backgroundColor: '#f4f6f1' },
  logout: { color: colors.green, fontWeight: '700', fontSize: 14, paddingVertical: 8, paddingLeft: 10 },
});
