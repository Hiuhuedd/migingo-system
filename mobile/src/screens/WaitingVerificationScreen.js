import React, { useState } from 'react';
import {
    View,
    Text,
    TouchableOpacity,
    StyleSheet,
    ActivityIndicator,
    Alert,
} from 'react-native';
import AsyncStorage from '@react-native-async-storage/async-storage';
import { login } from '../services/api';

export default function WaitingVerificationScreen({ route, navigation }) {
    const { email, username } = route.params || {};
    const [checking, setChecking] = useState(false);

    const handleCheckStatus = async () => {
        if (!email) {
            Alert.alert('Error', 'Email not found');
            return;
        }

        setChecking(true);
        try {
            // Try to login to check verification status
            const password = await AsyncStorage.getItem('temp_password');
            if (!password) {
                Alert.alert('Error', 'Please login again');
                navigation.replace('Login');
                return;
            }

            const response = await login(email, password);

            if (response.user.isVerified) {
                Alert.alert(
                    'Verified!',
                    'Your account has been verified. You can now access the app.',
                    [
                        {
                            text: 'Continue',
                            onPress: () => {
                                AsyncStorage.setItem('userToken', response.token);
                                AsyncStorage.setItem('userData', JSON.stringify(response.user));
                                navigation.replace('Stock');
                            }
                        }
                    ]
                );
            } else {
                Alert.alert('Not Yet', 'Your account is still pending verification. Please wait for admin approval.');
            }
        } catch (error) {
            Alert.alert('Error', 'Could not check status. Please try again later.');
        } finally {
            setChecking(false);
        }
    };

    const handleLogout = async () => {
        await AsyncStorage.clear();
        navigation.replace('Login');
    };

    return (
        <View style={styles.container}>
            <View style={styles.content}>
                <View style={styles.iconContainer}>
                    <Text style={styles.icon}>⏳</Text>
                </View>

                <Text style={styles.title}>Waiting for Verification</Text>
                <Text style={styles.subtitle}>
                    Hi {username || 'there'}! Your account has been created successfully.
                </Text>
                <Text style={styles.message}>
                    Please wait while an administrator verifies your account. You'll be able to access the app once verified.
                </Text>

                <TouchableOpacity
                    style={[styles.button, checking && styles.buttonDisabled]}
                    onPress={handleCheckStatus}
                    disabled={checking}
                >
                    {checking ? (
                        <ActivityIndicator color="#fff" />
                    ) : (
                        <Text style={styles.buttonText}>Check Status</Text>
                    )}
                </TouchableOpacity>

                <TouchableOpacity
                    style={styles.logoutButton}
                    onPress={handleLogout}
                >
                    <Text style={styles.logoutText}>Logout</Text>
                </TouchableOpacity>
            </View>
        </View>
    );
}

const styles = StyleSheet.create({
    container: {
        flex: 1,
        backgroundColor: '#f8f9fa',
    },
    content: {
        flex: 1,
        justifyContent: 'center',
        alignItems: 'center',
        padding: 24,
    },
    iconContainer: {
        width: 120,
        height: 120,
        borderRadius: 60,
        backgroundColor: '#fef3c7',
        justifyContent: 'center',
        alignItems: 'center',
        marginBottom: 24,
    },
    icon: {
        fontSize: 60,
    },
    title: {
        fontSize: 28,
        fontWeight: 'bold',
        color: '#1e293b',
        marginBottom: 12,
        textAlign: 'center',
    },
    subtitle: {
        fontSize: 16,
        color: '#64748b',
        marginBottom: 8,
        textAlign: 'center',
    },
    message: {
        fontSize: 14,
        color: '#94a3b8',
        textAlign: 'center',
        marginBottom: 32,
        lineHeight: 20,
    },
    button: {
        backgroundColor: '#0ea5e9',
        borderRadius: 12,
        padding: 16,
        alignItems: 'center',
        width: '100%',
        marginBottom: 12,
    },
    buttonDisabled: {
        opacity: 0.6,
    },
    buttonText: {
        color: '#fff',
        fontSize: 16,
        fontWeight: '600',
    },
    logoutButton: {
        padding: 12,
    },
    logoutText: {
        color: '#64748b',
        fontSize: 14,
    },
});
