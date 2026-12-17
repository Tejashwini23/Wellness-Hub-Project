import React, { useEffect, useRef, useState } from 'react';
import {
  ActivityIndicator,
  KeyboardAvoidingView,
  Platform,
  StyleSheet,
  Text,
  TextInput,
  TouchableOpacity,
  View,
} from 'react-native';
import { LinearGradient } from 'expo-linear-gradient';
import { useLocalSearchParams, useRouter } from 'expo-router';
import { LockKeyhole } from 'lucide-react-native';
import { useAuth } from '@/contexts/AuthContext';
import { useTheme } from '@/contexts/ThemeContext';
import { supabase } from '@/services/supabase';

type RecoveryParams = {
  access_token?: string | string[];
  code?: string | string[];
  refresh_token?: string | string[];
  type?: string | string[];
};

function getParam(value: string | string[] | undefined) {
  return Array.isArray(value) ? value[0] : value;
}

function withTimeout<T>(promise: Promise<T>, milliseconds = 10000): Promise<T> {
  let timeoutId: ReturnType<typeof setTimeout>;
  const timeout = new Promise<never>((_, reject) => {
    timeoutId = setTimeout(
      () => reject(new Error('The reset link verification timed out. Please request a new reset link.')),
      milliseconds
    );
  });

  return Promise.race([promise, timeout]).finally(() => clearTimeout(timeoutId));
}

export default function ResetPasswordScreen() {
  const params = useLocalSearchParams<RecoveryParams>();
  const router = useRouter();
  const { updatePassword } = useAuth();
  const { colors } = useTheme();
  const [isCheckingLink, setIsCheckingLink] = useState(true);
  const [linkError, setLinkError] = useState<string | null>(null);
  const [password, setPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [error, setError] = useState<string | null>(null);
  const [loading, setLoading] = useState(false);
  const [updated, setUpdated] = useState(false);
  const verificationStarted = useRef(false);

  useEffect(() => {
    if (verificationStarted.current) return;
    verificationStarted.current = true;

    async function verifyRecoveryLink() {
      try {
        let code = getParam(params.code);
        let accessToken = getParam(params.access_token);
        let refreshToken = getParam(params.refresh_token);
        let type = getParam(params.type);

        if (Platform.OS === 'web') {
          const query = new URLSearchParams(window.location.search);
          const hash = new URLSearchParams(window.location.hash.slice(1));

          code = code || query.get('code') || hash.get('code') || undefined;
          accessToken = accessToken || query.get('access_token') || hash.get('access_token') || undefined;
          refreshToken = refreshToken || query.get('refresh_token') || hash.get('refresh_token') || undefined;
          type = type || query.get('type') || hash.get('type') || undefined;

          const urlError =
            query.get('error_description') ||
            query.get('error') ||
            hash.get('error_description') ||
            hash.get('error');
          if (urlError) {
            throw new Error(urlError.replace(/\+/g, ' '));
          }
        }

        if (type && type !== 'recovery') {
          throw new Error('This link is not a password reset link.');
        }

        if (code) {
          const { error: exchangeError } = await withTimeout(
            supabase.auth.exchangeCodeForSession(code)
          );
          if (exchangeError) throw exchangeError;
        } else if (accessToken && refreshToken) {
          const { error: sessionError } = await withTimeout(supabase.auth.setSession({
            access_token: accessToken,
            refresh_token: refreshToken,
          }));
          if (sessionError) throw sessionError;
        } else {
          throw new Error('This password reset link is invalid or missing its verification details.');
        }

        const { data, error: sessionError } = await withTimeout(
          supabase.auth.getSession()
        );
        if (sessionError) throw sessionError;
        if (!data.session) {
          throw new Error('This password reset link is invalid or has expired. Request a new one and try again.');
        }

        setIsCheckingLink(false);
      } catch (verificationError) {
        console.error('Password reset link error:', verificationError);
        setLinkError(
          verificationError instanceof Error
            ? verificationError.message
            : 'Unable to verify this password reset link. Request a new one and try again.'
        );
        setIsCheckingLink(false);
      }
    }

    verifyRecoveryLink();
  }, [params.access_token, params.code, params.refresh_token, params.type]);

  async function handleUpdatePassword() {
    if (password.length < 6) {
      setError('Your password must be at least 6 characters long.');
      return;
    }
    if (password !== confirmPassword) {
      setError('The passwords do not match.');
      return;
    }

    setLoading(true);
    setError(null);
    const result = await updatePassword(password);
    if (result.error) {
      setError(result.error);
    } else {
      setUpdated(true);
    }
    setLoading(false);
  }

  const styles = createStyles(colors);

  return (
    <KeyboardAvoidingView
      style={styles.container}
      behavior={Platform.OS === 'ios' ? 'padding' : 'height'}
    >
      <LinearGradient colors={[colors.primary, colors.accent]} style={styles.gradient}>
        <View style={styles.content}>
          <View style={styles.header}>
            <LockKeyhole size={44} color="#FFFFFF" />
            <Text style={styles.title}>Reset your password</Text>
            <Text style={styles.subtitle}>Choose a new password for your account.</Text>
          </View>

          <View style={styles.form}>
            {isCheckingLink ? (
              <View style={styles.status}>
                <ActivityIndicator color={colors.primary} />
                <Text style={styles.statusText}>Verifying your reset link...</Text>
              </View>
            ) : linkError ? (
              <>
                <Text style={styles.errorText}>{linkError}</Text>
                <TouchableOpacity
                  style={styles.button}
                  onPress={() => router.replace('/(auth)/login')}
                >
                  <Text style={styles.buttonText}>Back to Sign In</Text>
                </TouchableOpacity>
              </>
            ) : updated ? (
              <>
                <Text style={styles.successText}>Your password has been updated.</Text>
                <TouchableOpacity
                  style={styles.button}
                  onPress={() => router.replace('/(tabs)')}
                >
                  <Text style={styles.buttonText}>Continue to Wellness Hub</Text>
                </TouchableOpacity>
              </>
            ) : (
              <>
                {error && <Text style={styles.errorText}>{error}</Text>}
                <TextInput
                  style={styles.input}
                  placeholder="New password"
                  placeholderTextColor={colors.textSecondary}
                  value={password}
                  onChangeText={(value) => {
                    setPassword(value);
                    setError(null);
                  }}
                  secureTextEntry
                  autoCapitalize="none"
                  autoCorrect={false}
                  editable={!loading}
                  accessibilityLabel="New password"
                />
                <TextInput
                  style={styles.input}
                  placeholder="Confirm new password"
                  placeholderTextColor={colors.textSecondary}
                  value={confirmPassword}
                  onChangeText={(value) => {
                    setConfirmPassword(value);
                    setError(null);
                  }}
                  secureTextEntry
                  autoCapitalize="none"
                  autoCorrect={false}
                  editable={!loading}
                  accessibilityLabel="Confirm new password"
                />
                <TouchableOpacity
                  style={[styles.button, loading && styles.buttonDisabled]}
                  onPress={handleUpdatePassword}
                  disabled={loading}
                >
                  {loading ? (
                    <ActivityIndicator color="#FFFFFF" />
                  ) : (
                    <Text style={styles.buttonText}>Update Password</Text>
                  )}
                </TouchableOpacity>
              </>
            )}
          </View>
        </View>
      </LinearGradient>
    </KeyboardAvoidingView>
  );
}

const createStyles = (colors: any) => StyleSheet.create({
  container: {
    flex: 1,
  },
  gradient: {
    flex: 1,
  },
  content: {
    flex: 1,
    justifyContent: 'center',
    padding: 24,
  },
  header: {
    alignItems: 'center',
    marginBottom: 32,
  },
  title: {
    color: '#FFFFFF',
    fontSize: 28,
    fontWeight: 'bold',
    marginTop: 16,
  },
  subtitle: {
    color: '#FFFFFF',
    fontSize: 16,
    marginTop: 8,
    opacity: 0.85,
    textAlign: 'center',
  },
  form: {
    backgroundColor: colors.surface,
    borderRadius: 16,
    padding: 24,
  },
  input: {
    backgroundColor: colors.background,
    borderColor: colors.border,
    borderRadius: 12,
    borderWidth: 1,
    color: colors.text,
    fontSize: 16,
    marginBottom: 16,
    padding: 16,
  },
  button: {
    alignItems: 'center',
    backgroundColor: colors.primary,
    borderRadius: 12,
    justifyContent: 'center',
    marginTop: 8,
    minHeight: 52,
    paddingVertical: 16,
  },
  buttonDisabled: {
    opacity: 0.6,
  },
  buttonText: {
    color: '#FFFFFF',
    fontSize: 16,
    fontWeight: '600',
  },
  errorText: {
    color: colors.error,
    fontSize: 14,
    marginBottom: 16,
    textAlign: 'center',
  },
  successText: {
    color: colors.text,
    fontSize: 16,
    textAlign: 'center',
  },
  status: {
    alignItems: 'center',
    gap: 12,
    paddingVertical: 16,
  },
  statusText: {
    color: colors.textSecondary,
    fontSize: 15,
  },
});
