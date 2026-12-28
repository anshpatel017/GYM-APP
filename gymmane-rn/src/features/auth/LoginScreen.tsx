import React, { useState } from 'react';
import {
  ActivityIndicator,
  KeyboardAvoidingView,
  Platform,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  View,
} from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { useTheme } from '../../theme/ThemeProvider';
import { Ph } from '../../icons/Ph';
import {
  ApiError,
  loginWithPhone,
  logoutAuth,
  type AuthStateSnapshot,
} from '../../services/api';
import { pullFromCloud } from '../../services/sync';

interface LoginScreenProps {
  auth: AuthStateSnapshot;
}

export function LoginScreen({ auth }: LoginScreenProps): React.JSX.Element {
  const insets = useSafeAreaInsets();
  const c = useTheme();
  const [phone, setPhone] = useState('');
  const [password, setPassword] = useState('');
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  if (auth.status === 'locked') {
    return (
      <View
        style={[
          styles.root,
          { backgroundColor: c.bg, paddingTop: insets.top + 24, paddingBottom: insets.bottom + 24 },
        ]}
      >
        <View style={[styles.card, { backgroundColor: c.bgRaised, borderColor: c.border }]}>
          <View style={[styles.iconCircle, { backgroundColor: c.bgRaised2 }]}>
            <Ph name="warning" size={28} color={c.danger} />
          </View>
          <Text style={[styles.title, { color: c.text }]}>
            Membership Expired / Account Inactive
          </Text>
          <Text style={[styles.subtitle, { color: c.textSecondary }]}>
            {auth.lockedReason || 'Membership Expired / Account Inactive — Contact Gym'}
          </Text>
          <Text style={[styles.hint, { color: c.textTertiary }]}>
            Please contact your gym front desk to renew or reactivate your membership.
          </Text>

          <Pressable
            onPress={() => void logoutAuth()}
            style={[styles.primaryBtn, { backgroundColor: c.ember }]}
          >
            <Text style={[styles.primaryBtnText, { color: c.onEmber }]}>
              Back to Login
            </Text>
          </Pressable>
        </View>
      </View>
    );
  }

  const handleLogin = async (): Promise<void> => {
    setError(null);
    const trimmedPhone = phone.trim();
    if (!trimmedPhone || !password) {
      setError('Phone number and password are required.');
      return;
    }

    setLoading(true);
    try {
      await loginWithPhone(trimmedPhone, password);
      await pullFromCloud();
    } catch (err) {
      if (err instanceof ApiError && err.status === 403) {
        // Locked state is handled via authState subscription
        return;
      }
      if (err instanceof ApiError && err.isNetworkError) {
        setError('Unable to reach gym server. Check your connection and try again.');
      } else {
        setError(err instanceof Error ? err.message : 'Unable to sign in');
      }
    } finally {
      setLoading(false);
    }
  };

  return (
    <KeyboardAvoidingView
      style={{ flex: 1, backgroundColor: c.bg }}
      behavior={Platform.OS === 'ios' ? 'padding' : undefined}
    >
      <ScrollView
        contentContainerStyle={[
          styles.scrollContent,
          { paddingTop: insets.top + 24, paddingBottom: insets.bottom + 24 },
        ]}
        keyboardShouldPersistTaps="handled"
      >
        <View style={[styles.card, { backgroundColor: c.bgRaised, borderColor: c.border }]}>
          <View style={[styles.iconCircle, { backgroundColor: c.bgRaised2 }]}>
            <Ph name="barbell" size={28} color={c.accent} />
          </View>
          <Text style={[styles.title, { color: c.text }]}>GymMane</Text>
          <Text style={[styles.subtitle, { color: c.textSecondary }]}>
            Sign in with your gym member account to sync your workouts.
          </Text>

          {error != null ? (
            <View style={[styles.errorBox, { borderColor: c.danger, backgroundColor: c.bgRaised2 }]}>
              <Text style={[styles.errorText, { color: c.danger }]}>{error}</Text>
            </View>
          ) : null}

          <View style={styles.field}>
            <Text style={[styles.label, { color: c.textSecondary }]}>Phone Number</Text>
            <TextInput
              value={phone}
              onChangeText={setPhone}
              placeholder="e.g. 9999999999"
              placeholderTextColor={c.textTertiary}
              keyboardType="phone-pad"
              autoCapitalize="none"
              editable={!loading}
              style={[
                styles.input,
                {
                  backgroundColor: c.bg,
                  borderColor: c.border,
                  color: c.text,
                },
              ]}
            />
          </View>

          <View style={styles.field}>
            <Text style={[styles.label, { color: c.textSecondary }]}>Password</Text>
            <TextInput
              value={password}
              onChangeText={setPassword}
              placeholder="Enter your password"
              placeholderTextColor={c.textTertiary}
              secureTextEntry
              editable={!loading}
              onSubmitEditing={() => void handleLogin()}
              style={[
                styles.input,
                {
                  backgroundColor: c.bg,
                  borderColor: c.border,
                  color: c.text,
                },
              ]}
            />
          </View>

          <Pressable
            onPress={() => void handleLogin()}
            disabled={loading}
            style={[
              styles.primaryBtn,
              { backgroundColor: c.ember, opacity: loading ? 0.7 : 1 },
            ]}
          >
            {loading ? (
              <ActivityIndicator size="small" color={c.onEmber} />
            ) : (
              <Text style={[styles.primaryBtnText, { color: c.onEmber }]}>Sign In</Text>
            )}
          </Pressable>
        </View>
      </ScrollView>
    </KeyboardAvoidingView>
  );
}

const styles = StyleSheet.create({
  root: {
    flex: 1,
    justifyContent: 'center',
    paddingHorizontal: 20,
  },
  scrollContent: {
    flexGrow: 1,
    justifyContent: 'center',
    paddingHorizontal: 20,
  },
  card: {
    borderRadius: 20,
    borderWidth: StyleSheet.hairlineWidth,
    padding: 24,
    width: '100%',
    maxWidth: 420,
    alignSelf: 'center',
  },
  iconCircle: {
    width: 56,
    height: 56,
    borderRadius: 28,
    alignItems: 'center',
    justifyContent: 'center',
    alignSelf: 'center',
    marginBottom: 14,
  },
  title: {
    fontSize: 22,
    fontWeight: '800',
    textAlign: 'center',
    letterSpacing: -0.3,
  },
  subtitle: {
    fontSize: 13.5,
    lineHeight: 19,
    textAlign: 'center',
    marginTop: 6,
    marginBottom: 20,
  },
  hint: {
    fontSize: 12.5,
    lineHeight: 18,
    textAlign: 'center',
    marginBottom: 20,
  },
  errorBox: {
    borderRadius: 12,
    borderWidth: 1,
    paddingHorizontal: 14,
    paddingVertical: 10,
    marginBottom: 16,
  },
  errorText: {
    fontSize: 13,
    fontWeight: '600',
  },
  field: {
    marginBottom: 14,
  },
  label: {
    fontSize: 12,
    fontWeight: '700',
    marginBottom: 6,
  },
  input: {
    borderRadius: 12,
    borderWidth: 1,
    paddingHorizontal: 14,
    paddingVertical: 12,
    fontSize: 15,
  },
  primaryBtn: {
    marginTop: 8,
    borderRadius: 14,
    paddingVertical: 14,
    alignItems: 'center',
    justifyContent: 'center',
  },
  primaryBtnText: {
    fontSize: 15,
    fontWeight: '700',
  },
});
