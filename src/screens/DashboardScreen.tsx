import React, { useCallback, useMemo, useRef, useState, useEffect } from 'react';
import {
  View,
  TextInput,
  Pressable,
  Animated,
  Dimensions,
  Easing,
  NativeScrollEvent,
  NativeSyntheticEvent,
  ScrollView,
  StyleSheet,
} from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import Svg, { Path } from 'react-native-svg';
import { useNetworkNotices } from '../hooks/useNetworkNotices';
import {
  useTrendingDapps,
  getActivityColor,
} from '../hooks/useTrendingDapps';
import {
  ActivityDot,
  ArrowIcon,
  Button,
  Column,
  DrawerItem,
  HeaderBar,
  Row,
  SideDrawer,
  Text,
} from '../components';
import { colors, spacing, typography, borderRadius } from '../theme';
import SShieldLogo from '../components/atoms/Logo';

const { height: SCREEN_HEIGHT } = Dimensions.get('window');
const SEARCH_BAR_HEIGHT = 44;

/**
 * FIXED HERO CONSTANTS
 */
const LOGO_SIZE = 120;
const SEARCH_BAR_GAP = spacing.lg; // 18
const SEARCH_BAR_TOTAL_HEIGHT = 44;
const HERO_HEIGHT = LOGO_SIZE + SEARCH_BAR_GAP + SEARCH_BAR_TOTAL_HEIGHT;
const FIXED_HERO_TOP = (SCREEN_HEIGHT / 2) - (HERO_HEIGHT / 2) - 60;

const WideChevronDown: React.FC<{ color: string; size?: number }> = ({
  color,
  size = 32,
}) => (
  <Svg width={size} height={size * 0.4} viewBox="0 0 48 20">
    <Path d="M4 2 L24 18 L44 2" stroke={color} strokeWidth={4} strokeLinecap="round" strokeLinejoin="round" fill="none" />
  </Svg>
);

const DappRow: React.FC<{
  dapp: { id: string; name: string; desc: string; url: string; activityLevel: string };
  onPress: () => void;
}> = ({ dapp, onPress }) => {
  const activityColor = getActivityColor(dapp.activityLevel as any);
  return (
    <Pressable onPress={onPress} style={styles.dappRow}>
      <Row gap="sm" align="center" style={{ flex: 1 }}>
        <ActivityDot color={activityColor} />
        <Column gap="xs" style={{ flex: 1 }}>
          <Text variant="body" style={{ fontWeight: '600' }}>{dapp.name}</Text>
          <Text variant="caption" style={{ color: colors.text_secondary }}>{dapp.desc}</Text>
        </Column>
      </Row>
    </Pressable>
  );
};

const DashboardScreen: React.FC<any> = ({ navigation }) => {
  const insets = useSafeAreaInsets();
  const { activeNotice, dismiss } = useNetworkNotices();
  const [urlInput, setUrlInput] = useState('zhtp://central.sov');
  const scrollY = useRef(new Animated.Value(0)).current;
  const scrollRef = useRef<ScrollView>(null);

  // ── Sticky search bar constants ──
  const HEADER_BAR_HEIGHT = insets.top + spacing.xs + 40 + spacing.xs + 8;
  const SEARCH_BAR_SCROLL_DISTANCE = Math.max(
    0,
    FIXED_HERO_TOP + LOGO_SIZE + SEARCH_BAR_GAP - HEADER_BAR_HEIGHT,
  );

  // Logo fades out as it scrolls up (completes early in the scroll)
  const logoOpacity = scrollY.interpolate({
    inputRange: [0, SEARCH_BAR_SCROLL_DISTANCE * 0.4],
    outputRange: [1, 0],
    extrapolate: 'clamp',
  });

  // Sticky translate: keeps hero content pinned under header once it reaches the top
  const stickyTranslate = scrollY.interpolate({
    inputRange: [0, SEARCH_BAR_SCROLL_DISTANCE, SEARCH_BAR_SCROLL_DISTANCE + SCREEN_HEIGHT],
    outputRange: [0, 0, SCREEN_HEIGHT],
    extrapolateLeft: 'clamp',
    extrapolateRight: 'extend',
  });

  const bobAnim = useRef(new Animated.Value(0)).current;

  useEffect(() => {
    const bob = Animated.loop(
      Animated.sequence([
        Animated.timing(bobAnim, { toValue: -4, duration: 1200, easing: Easing.inOut(Easing.sin), useNativeDriver: true }),
        Animated.timing(bobAnim, { toValue: 4, duration: 1200, easing: Easing.inOut(Easing.sin), useNativeDriver: true }),
        Animated.timing(bobAnim, { toValue: 0, duration: 1200, easing: Easing.inOut(Easing.sin), useNativeDriver: true }),
      ]),
    );
    bob.start();
    return () => { bob.stop(); };
  }, [bobAnim]);

  const trendingDapps = useTrendingDapps();
  const loadedDapps = useMemo(() => {
    if (!trendingDapps) return [];
    return trendingDapps.slice(0, 3).map(d => ({
      id: d.id,
      name: d.name,
      desc: d.desc,
      url: d.url,
      activityLevel: d.activityLevel,
    }));
  }, [trendingDapps]);

  const openBrowser = useCallback((url?: string) => {
    const targetUrl = url || urlInput;
    if (targetUrl.startsWith('zhtp://') && targetUrl.length > 7) {
      navigation.navigate('Browser', { url: targetUrl });
    } else {
      navigation.navigate('Web4SearchResults', { query: targetUrl });
    }
  }, [navigation, urlInput]);

  const handleScroll = Animated.event(
    [{ nativeEvent: { contentOffset: { y: scrollY } } }],
    { useNativeDriver: true }
  );

  const NOTICE_STYLE: Record<'info' | 'warning' | 'error', { bg: string; border: string; text: string; icon: string }> = {
    error:   { bg: '#3D1515', border: '#7B2020', text: '#FF6B6B', icon: '⚠' },
    warning: { bg: '#3D2E00', border: '#7B5C00', text: '#FFB800', icon: '⚡' },
    info:    { bg: '#0D2D45', border: '#0E4B7A', text: '#4FC3F7', icon: 'ℹ' },
  };

  return (
    <View style={{ flex: 1, backgroundColor: colors.bg_darkest }}>
      {/* HeaderBar - absolute at top */}
      <View style={{ zIndex: 500, position: 'absolute', top: 0, left: 0, right: 0 }}>
        <HeaderBar />
        {activeNotice && (
          <Pressable
            onPress={() => dismiss(activeNotice.id)}
            style={{ flexDirection: 'row', alignItems: 'center', backgroundColor: NOTICE_STYLE[activeNotice.level].bg, borderBottomWidth: 1, borderBottomColor: NOTICE_STYLE[activeNotice.level].border, paddingVertical: spacing.sm, paddingHorizontal: spacing.lg, gap: spacing.sm }}
          >
            <Text style={{ fontSize: typography.size.sm, color: NOTICE_STYLE[activeNotice.level].text }}>{NOTICE_STYLE[activeNotice.level].icon}</Text>
            <Text style={{ flex: 1, fontSize: typography.size.xs, color: NOTICE_STYLE[activeNotice.level].text, lineHeight: 18 }}>{activeNotice.message}</Text>
            <Text style={{ fontSize: typography.size.md, color: NOTICE_STYLE[activeNotice.level].text, opacity: 0.7 }}>×</Text>
          </Pressable>
        )}
      </View>

      {/* ScrollView contains everything — touch handling works naturally */}
      <Animated.ScrollView
        ref={scrollRef}
        onScroll={handleScroll}
        scrollEventThrottle={16}
        showsVerticalScrollIndicator={false}
        snapToOffsets={[0, SEARCH_BAR_SCROLL_DISTANCE]}
        snapToEnd={false}
        decelerationRate="fast"
        contentContainerStyle={{ paddingBottom: SCREEN_HEIGHT }}
        style={{ flex: 1 }}
      >
        {/* Top spacer: pushes hero to center of screen initially */}
        <View style={{ height: FIXED_HERO_TOP }} />

        {/* Hero content — scrolls up, then sticks under header via stickyTranslate */}
        <Animated.View style={{ transform: [{ translateY: stickyTranslate }] }}>
          {/* Logo — fades out as it scrolls up */}
          <Animated.View style={{ opacity: logoOpacity, alignItems: 'center' }}>
            <SShieldLogo size={120} />
          </Animated.View>

          {/* Search bar */}
          <View style={styles.searchBarWrapper}>
            <View style={styles.searchBarInner}>
              <View style={styles.inputContainer}>
                <TextInput
                  placeholder="Search or enter zhtp://..."
                  placeholderTextColor={colors.text_placeholder}
                  value={urlInput}
                  onChangeText={setUrlInput}
                  onSubmitEditing={() => openBrowser()}
                  autoCapitalize="none"
                  autoCorrect={false}
                  keyboardType="url"
                  returnKeyType="go"
                  style={styles.textInput}
                />
              </View>
              <Button onPress={() => openBrowser()} size="sm" variant="primary" style={styles.goButton}>
                <ArrowIcon direction="right" size={16} color={colors.text_primary} />
              </Button>
            </View>
          </View>

          {/* Domains section + indicator overlay */}
          <View style={styles.domainsSection}>
            <Text variant="h3" style={styles.domainsTitle}>Domains</Text>
            {loadedDapps.map(dapp => (
              <DappRow
                key={dapp.id}
                dapp={dapp}
                onPress={() => openBrowser(dapp.url)}
              />
            ))}

            {/* Indicator overlay — covers domains, fades out on scroll */}
            <Animated.View
              style={[
                styles.indicatorOverlay,
                {
                  opacity: scrollY.interpolate({
                    inputRange: [0, 80],
                    outputRange: [1, 0],
                    extrapolate: 'clamp',
                  }),
                  transform: [{ translateY: bobAnim }],
                },
              ]}
              pointerEvents="none"
            >
              <Text style={styles.indicatorText} numberOfLines={1}>Scroll up to browse domains</Text>
              <WideChevronDown color={colors.text_secondary} size={18} />
            </Animated.View>
          </View>
        </Animated.View>

        {/* Bottom spacer for extra scroll room */}
        <View style={{ height: SCREEN_HEIGHT }} />
      </Animated.ScrollView>
    </View>
  );
};

const styles = StyleSheet.create({
  searchBarWrapper: {
    width: '100%',
    paddingHorizontal: spacing.lg,
    marginTop: spacing.lg,
  },
  searchBarInner: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.xs,
    height: SEARCH_BAR_HEIGHT,
  },
  inputContainer: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    borderRadius: 12,
    backgroundColor: colors.bg_dark,
    borderWidth: 1,
    borderColor: colors.border,
    paddingHorizontal: spacing.sm,
    height: 40,
  },
  textInput: {
    flex: 1,
    color: colors.text_primary,
    fontSize: 14,
    paddingVertical: 0,
    height: '100%',
  },
  goButton: {
    width: 36,
    height: 36,
    paddingHorizontal: 0,
    paddingVertical: 0,
    justifyContent: 'center',
    alignItems: 'center',
    borderRadius: 18,
  },
  indicatorText: {
    fontWeight: '600',
    color: colors.text_secondary,
    marginBottom: spacing.xs,
  },
  indicatorOverlay: {
    position: 'absolute',
    top: 0,
    left: 0,
    right: 0,
    bottom: 0,
    alignItems: 'center',
    justifyContent: 'flex-start',
    backgroundColor: colors.bg_darkest,
    paddingTop: spacing.md,
  },
  domainsSection: {
    width: '100%',
    paddingHorizontal: spacing.lg,
    paddingTop: spacing.sm,
    backgroundColor: colors.bg_darkest,
    minHeight: SCREEN_HEIGHT * 0.5,
    overflow: 'hidden',
  },
  domainsTitle: {
    marginBottom: spacing.md,
    color: colors.text_primary,
    fontSize: 20,
    fontWeight: '600',
  },
  dappRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    paddingVertical: spacing.sm,
    paddingHorizontal: spacing.md,
    borderRadius: borderRadius.lg,
    backgroundColor: colors.bg_darker,
    marginBottom: spacing.sm,
  },
});

export default DashboardScreen;
