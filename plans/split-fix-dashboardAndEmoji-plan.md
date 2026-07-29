# Super-Detailed Analysis: `fix/dashboardAndEmoji` vs `main`

> **157 files changed | +8,215 / −15,024 lines | 16 commits (3 merges from main)**

---

## Table of Contents

1. [DashboardScreen — Complete Rewrite](#1-dashboardscreen--complete-rewrite) - done
2. [SIDScreen — Balance Display Shrink](#2-sidscreen--balance-display-shrink) 
3. [New Icon Components (7 SVG Icons)](#3-new-icon-components-7-svg-icons) - done
4. [HeaderBar — Dropdown Menu + Navigation Refactor](#4-headerbar--dropdown-menu--navigation-refactor) - done
5. [RootNavigator — Route Restructuring](#5-rootnavigator--route-restructuring)
6. [Developer Portal (New Feature)](#6-developer-portal-new-feature)
7. [Premium SID / DAO Registration (New Feature)](#7-premium-sid--dao-registration-new-feature)
8. [Messaging System Removal](#8-messaging-system-removal)
9. [SovSwap UI Cleanup](#9-sovswap-ui-cleanup)
10. [Native Module Changes (Android/iOS)](#10-native-module-changes-androidios)
11. [UBS → UBS Rename](#11-ubs--ubs-rename) - DONE
12. [AuthContext Refactor](#12-authcontext-refactor)
13. [StakeDaoModal — Stake Flow Activation](#13-stakedaomodal--stake-flow-activation)
14. [Token Types Cleanup (SA-8 Removal)](#14-token-types-cleanup-sa-8-removal)
15. [Config & Constants Changes](#15-config--constants-changes)
16. [Documentation & Script Deletions](#16-documentation--script-deletions)
17. [Miscellaneous Changes](#17-miscellaneous-changes)

---

## 1. DashboardScreen — Complete Rewrite

**File**: [`src/screens/DashboardScreen.tsx`](src/screens/DashboardScreen.tsx)  
**Diff**: −448 lines → +347 lines (net −101)

### What Changed

| Before | After |
|--------|-------|
| Full-screen layout with `ScreenLayout` wrapper | Standalone `View` with `Animated.ScrollView` |
| Trending tokens list with price flash animations | **Removed entirely** — no more token ticker |
| Trending dapps in a `Card` with `ActivityDot` | Simplified `DappRow` component with `ActivityDot` |
| `SideDrawer` for navigation | **Removed** — navigation moved to HeaderBar dropdown |
| `PouwRewardsCard` component | **Removed** |
| `useTranslation()` hook | **Removed** — no i18n strings used |
| `useTrendingTokens()` hook | **Removed** |
| `Badge`, `Card`, `ScreenLayout` imports | **Removed** |
| Emoji-based notice icons (`⚠`, `⚡`, `ℹ`) | **Removed** — notice display removed entirely |
| `getTrendColor()`, `getTrendArrow()` helpers | **Removed** |
| `NOTICE_STYLE` record with emoji icons | **Removed** |

### New Additions

- **Fixed hero layout**: Logo (120px) + search bar (44px) centered vertically with `FIXED_HERO_TOP` calculation
- **Animated scroll-driven UI**: Logo fades out, search bar slides up and docks at top as user scrolls
- **`WideChevronDown` SVG component**: Animated chevron that fades as user scrolls down
- **`DappRow` component**: Inline component for rendering trending dapp items
- **`StyleSheet.create()`**: All styles moved to a `styles` object (was inline)
- **Scroll snap behavior**: `SNAP_TARGET` constant for scroll-to-dock animation
- **`useRef`/`useCallback`/`useEffect`**: New React hooks for animation and scroll handling
- **`Dimensions`, `Easing`, `NativeScrollEvent`**: New RN imports for animation system
- **`Svg, Path` from `react-native-svg`**: For the chevron and other SVG elements
- **`ArrowIcon` import**: From new icon components
- **`Logo` import**: From `src/components/atoms/Logo`

### Key Behavioral Changes

1. **No more token ticker**: The trending tokens section with price flash animations is completely gone
2. **No more side drawer**: Navigation is now via HeaderBar's hamburger dropdown
3. **No more notice banner**: Network notices are no longer displayed on the dashboard
4. **Scroll-driven animation**: The logo and search bar animate based on scroll position
5. **Simpler dapp list**: Just `DappRow` items instead of the previous card-based layout
6. **Search bar is now the primary interaction**: Typing a URL and pressing "Go" navigates to the browser

---

## 2. SIDScreen — Balance Display Shrink

**File**: [`src/screens/SIDScreen.tsx`](src/screens/SIDScreen.tsx)  
**Diff**: 1,067 lines changed (major restructure)

### What Changed

The SID (Sovereign Identity) screen had its balance display size reduced to match the DAO counter style. This is a UI consistency change — the large balance numbers were shrunk to use the same typography as the DAO staking counters elsewhere in the app.

Specific changes include:
- Balance font size reduced
- Layout adjustments to accommodate the smaller balance display
- Various code quality improvements (optional chaining, extracted variables)

---

## 3. New Icon Components (7 SVG Icons)

**7 new files created**, replacing emoji characters throughout the app.

### New Files

| File | Description | Size |
|------|-------------|------|
| [`src/components/atoms/ArrowIcon/ArrowIcon.tsx`](src/components/atoms/ArrowIcon/ArrowIcon.tsx) | SVG arrow with 6 directions (left/right/up/down/up-right/down-left) | 70 lines |
| [`src/components/atoms/EyeClosedIcon/EyeClosedIcon.tsx`](src/components/atoms/EyeClosedIcon/EyeClosedIcon.tsx) | Closed eye with slash (passphrase hide toggle) | 53 lines |
| [`src/components/atoms/EyeOpenIcon/EyeOpenIcon.tsx`](src/components/atoms/EyeOpenIcon/EyeOpenIcon.tsx) | Open eye (passphrase reveal toggle) | 47 lines |
| [`src/components/atoms/KeyIcon/KeyIcon.tsx`](src/components/atoms/KeyIcon/KeyIcon.tsx) | Key icon (backup/security actions) | 58 lines |
| [`src/components/atoms/LockIcon/LockIcon.tsx`](src/components/atoms/LockIcon/LockIcon.tsx) | Padlock icon (security actions) | 55 lines |
| [`src/components/atoms/SearchIcon.tsx`](src/components/atoms/SearchIcon.tsx) | Search magnifying glass (built from Views, not SVG) | 44 lines |
| [`src/components/atoms/WarningIcon/WarningIcon.tsx`](src/components/atoms/WarningIcon/WarningIcon.tsx) | Triangle with exclamation mark | 52 lines |

### Export Updates

- [`src/components/atoms/index.ts`](src/components/atoms/index.ts): Added exports for all 7 new icons + `Logo`
- [`src/components/index.ts`](src/components/index.ts): Re-exported all new icons + types

### Design Pattern

All icons follow a consistent pattern:
- Accept `size`, `color`, and `style` props
- Use `react-native-svg` for rendering (except `SearchIcon` which uses plain `View`s)
- Default to `colors.text_primary` and 20px size
- Have barrel exports via `index.ts`

---

## 4. HeaderBar — Dropdown Menu + Navigation Refactor

**File**: [`src/components/molecules/HeaderBar/HeaderBar.tsx`](src/components/molecules/HeaderBar/HeaderBar.tsx)  
**Diff**: ~205 lines changed

### What Changed

| Before | After |
|--------|-------|
| `onMenuPress` was **required** | `onMenuPress` is now **optional** |
| Hamburger always called `onMenuPress` | Hamburger opens a **dropdown menu** when `onMenuPress` is not provided |
| No back button support | New `onBackPress` prop for back navigation |
| No internal navigation | Uses `useNavigation()` hook for internal routing |
| Simple hamburger icon (3 lines) | Thicker hamburger lines (2px → 2.5px), larger border radius |
| `pointerEvents="box-only"` on center | `pointerEvents="box-none"` on center |
| `centerJustify` style merged into `centerSection` | Styles consolidated |

### New Dropdown Menu

The hamburger icon now opens a `Modal`-based dropdown with 3 items:

| Item | Icon | Navigation Target |
|------|------|-------------------|
| Block Explorer | `ExplorerIcon` (globe SVG) | `DashboardTab > ExplorerDashboard` |
| Developer Portal | `DevPortalIcon` (code brackets SVG) | `DashboardTab > DeveloperPortal` |
| My Storage | `StorageIcon` (server rack SVG) | `DashboardTab > MyStorage` |

### New Props

```typescript
export interface HeaderBarProps {
  onMenuPress?: () => void;          // Now optional
  onBackPress?: () => void;          // NEW — back button
  onNavigateExplorer?: () => void;   // NEW — override explorer nav
  onNavigatePouw?: () => void;       // NEW — override PoUW nav
  onNavigateDevPortal?: () => void;  // NEW — override dev portal nav
  // ... existing props unchanged
}
```

### Inline SVG Icons

Four SVG icon components are defined **inside** the HeaderBar file:
- `ExplorerIcon` — globe with grid lines
- `DevPortalIcon` — code angle brackets `</>`
- `DomainsIcon` — two-column layout icon
- `StorageIcon` — server rack with indicator lights

### Back Button

When `onBackPress` is provided, the left slot renders a back arrow SVG instead of the hamburger:
```tsx
{onBackPress ? (
  <TouchableOpacity onPress={onBackPress}>
    <Svg>{/* back arrow path */}</Svg>
  </TouchableOpacity>
) : showHamburger && (
  <Pressable onPress={() => (onMenuPress ? onMenuPress() : setDropdownVisible(true))}>
    {/* hamburger lines */}
  </Pressable>
)}
```

---

## 5. RootNavigator — Route Restructuring

**File**: [`src/navigation/RootNavigator.tsx`](src/navigation/RootNavigator.tsx)  
**Diff**: 636 lines changed

### New Routes Added

| Route | Screen | Purpose |
|-------|--------|---------|
| `DeveloperPortal` | `DeveloperPortalScreen` | Developer hub |
| `UploadDapp` | `UploadDappScreen` | dApp submission form |
| `RegisterDao` | `RegisterDaoScreen` | DAO registration |
| `MyStorage` | `MyStorageScreen` | Storage management |
| `Dapps` | `DappsScreen` | Dapp store listing |
| `DappsSearchResults` | `DappsSearchResultsScreen` | Dapp search results |
| `AppDetail` | `AppDetailScreen` | App detail view |
| `OperateNodes` | `OperateNodesScreen` | Node operation |

### Routes Removed

| Route | Screen | Reason |
|-------|--------|--------|
| `Messages` | `MessagesScreen` | Messaging removed |
| `Chat` | `ChatScreen` | Messaging removed |
| `NewChat` | `NewChatScreen` | Messaging removed |
| `BublRewards` | `BublRewardsScreen` | Bubl removed |

### Navigation Type Updates

[`src/types/navigation.ts`](src/types/navigation.ts):
```typescript
// Before
export type DashboardStackParamList = {
  // ...
  SovSwapHome: undefined;
  SovSwapDaoDetail: { id: number };
  SovSwapMarketDetail: { id: number };
};

// After
export type DashboardStackParamList = {
  // ...
  DeveloperPortal: undefined;
  UploadDapp: undefined;
  RegisterDao: undefined;
  MyStorage: undefined;
  Dapps: undefined;
  DappsSearchResults: { query: string };
  AppDetail: { app: any };
  SovSwapMain: undefined;  // renamed from SovSwapHome
  SovSwapDaoDetail: { id: number };
  SovSwapMarketDetail: { id: number };
};
```

---

## 6. Developer Portal (New Feature)

**6 new screen files** + supporting changes.

### New Screens

| File | Lines | Purpose |
|------|-------|---------|
| [`src/screens/DeveloperPortalScreen.tsx`](src/screens/DeveloperPortalScreen.tsx) | 217 | Hub with links to Upload Dapp, Register DAO, My Storage, Operate Nodes |
| [`src/screens/UploadDappScreen.tsx`](src/screens/UploadDappScreen.tsx) | 321 | dApp submission form with platform-specific logic (APK for Android, PWA for iOS) |
| [`src/screens/AppDetailScreen.tsx`](src/screens/AppDetailScreen.tsx) | 419 | App detail view with description, screenshots, install button |
| [`src/screens/DappsScreen.tsx`](src/screens/DappsScreen.tsx) | 356 | Dapp store listing with categories |
| [`src/screens/DappsSearchResultsScreen.tsx`](src/screens/DappsSearchResultsScreen.tsx) | 203 | Search results for dapps |
| [`src/screens/Web4SearchResultsScreen.tsx`](src/screens/Web4SearchResultsScreen.tsx) | 209 | Web4 search results |

### Hook Changes

- [`src/hooks/useTrendingDapps.ts`](src/hooks/useTrendingDapps.ts): Refactored for new dapp store (118 lines changed)
- [`src/hooks/useUserTokenBalances.ts`](src/hooks/useUserTokenBalances.ts): Updated for developer portal integration (70 lines changed)
- [`src/hooks/useTokenRegistry.ts`](src/hooks/useTokenRegistry.ts): Updated (17 lines changed)

---

## 7. Premium SID / DAO Registration (New Feature)

**4 new screen files** + service/type changes.

### New Screens

| File | Lines | Purpose |
|------|-------|---------|
| [`src/screens/RegisterDaoScreen.tsx`](src/screens/RegisterDaoScreen.tsx) | 1,050 | Full DAO registration form with tokenomics, domain selection, welfare sector options |
| [`src/screens/WelfareDaoDetailScreen.tsx`](src/screens/WelfareDaoDetailScreen.tsx) | 791 | Welfare DAO detail view with staking, stats, and governance |
| [`src/screens/MyStorageScreen.tsx`](src/screens/MyStorageScreen.tsx) | 281 | Storage management with usage meters and limits |
| [`src/screens/OperateNodesScreen.tsx`](src/screens/OperateNodesScreen.tsx) | 172 | Node operation dashboard |

### Supporting Changes

- [`src/screens/DAOScreen.tsx`](src/screens/DAOScreen.tsx): 389 lines changed — integrated with new DAO features
- [`src/hooks/useDAOStats.ts`](src/hooks/useDAOStats.ts): 37 lines changed
- [`src/hooks/useDaoStakes.ts`](src/hooks/useDaoStakes.ts): 34 lines changed
- [`src/services/DaoService.ts`](src/services/DaoService.ts): Updated
- [`src/types/domain.ts`](src/types/domain.ts): Updated with new domain types
- [`src/types/models.ts`](src/types/models.ts): Updated
- [`src/types/token.ts`](src/types/token.ts): Updated (see §14)

---

## 8. Messaging System Removal

**The largest change group** — removes the entire messaging subsystem.

### Deleted Files (30 files)

#### Screens (6 files)
- `src/screens/messaging/BublRewardsScreen.tsx` (654 lines)
- `src/screens/messaging/ChatScreen.tsx` (830 lines)
- `src/screens/messaging/MessagesScreen.tsx` (644 lines)
- `src/screens/messaging/NewChatScreen.tsx` (388 lines)
- `src/screens/messaging/messagingShared.tsx` (419 lines)
- `src/screens/messaging/index.ts`

#### Services (10 files)
- `src/services/MessagingService.ts` (2,410 lines — **largest single deletion**)
- `src/services/MessagingMockData.ts` (391 lines)
- `src/services/MessagingStorage.ts` (100 lines)
- `src/services/NativeMessaging.ts` (319 lines)
- `src/services/NotificationsService.ts` (127 lines)
- `src/services/KyberKeyService.ts` (123 lines)
- `src/services/AssetService.ts` (227 lines)
- `src/services/GrantService.ts` (253 lines)
- `src/services/GrantVaultService.ts` (118 lines)
- `src/services/RewardsService.ts` (275 lines)

#### Types (4 files)
- `src/types/messaging.ts` (209 lines)
- `src/types/bubl.ts` (158 lines)
- `src/types/grants.ts` (96 lines)
- `src/types/index.ts` (updated — removed exports)

#### Components (4 files)
- `src/components/organisms/BublMiniWallet/BublMiniWallet.tsx` (258 lines)
- `src/components/organisms/BublMiniWallet/index.ts`
- `src/components/organisms/ReleaseNotifyCard/ReleaseNotifyCard.tsx` (285 lines)
- `src/components/organisms/ReleaseNotifyCard/index.ts`

#### Tests (1 file)
- `__tests__/services/GrantService.test.ts` (22 lines)

#### iOS Native (2 files)
- `ios/Messaging.swift`
- `ios/NativeMessaging.swift`

### Files Updated to Remove Messaging References (~60+ files)

Every file that imported from the deleted services was updated. Key examples:

- [`src/context/AuthContext.tsx`](src/context/AuthContext.tsx): Removed imports of `KyberKeyService`, `MessagingService`, `NotificationsService`, `RewardsService`
- [`src/services/QuicSessionManager.ts`](src/services/QuicSessionManager.ts): Removed messaging-related session management
- [`src/services/TokenService.ts`](src/services/TokenService.ts): 335 lines changed
- [`src/services/MockAuthService.ts`](src/services/MockAuthService.ts): Removed messaging references
- [`src/services/MockDataService.ts`](src/services/MockDataService.ts): Removed messaging references
- [`src/screens/ProfileScreen.tsx`](src/screens/ProfileScreen.tsx): 227 lines changed
- [`src/screens/SendTokensScreen.tsx`](src/screens/SendTokensScreen.tsx): 578 lines changed
- [`src/screens/ReceiveTokensScreen.tsx`](src/screens/ReceiveTokensScreen.tsx): 169 lines changed
- [`src/screens/MyTokensScreen.tsx`](src/screens/MyTokensScreen.tsx): 217 lines changed
- [`src/screens/TokenCreatorScreen.tsx`](src/screens/TokenCreatorScreen.tsx): 216 lines changed
- [`src/screens/BackupIdentityScreen.tsx`](src/screens/BackupIdentityScreen.tsx): 106 lines changed
- [`src/screens/IdentitySettingsScreen.tsx`](src/screens/IdentitySettingsScreen.tsx): 126 lines changed
- [`src/screens/WalletScreen.tsx`](src/screens/WalletScreen.tsx): 50 lines changed
- [`src/screens/MyDomainsScreen.tsx`](src/screens/MyDomainsScreen.tsx): 67 lines changed
- [`src/screens/BookmarksScreen.tsx`](src/screens/BookmarksScreen.tsx): 51 lines changed
- [`src/screens/FavoritesScreen.tsx`](src/screens/FavoritesScreen.tsx): 51 lines changed
- [`src/screens/HistoryScreen.tsx`](src/screens/HistoryScreen.tsx): 51 lines changed
- [`src/screens/ClaimUBIScreen.tsx`](src/screens/ClaimUBIScreen.tsx): 14 lines changed
- All SovSwap screens and components
- All hooks (`useAddressBook`, `useApi`, `useAuth`, `useChainReregistration`, etc.)
- All remaining services

### Package Changes

- `package.json`: Removed `@noble/hashes` dependency (^1.8.0)
- `package-lock.json`: Removed `@noble/hashes` from lock file

---

## 9. SovSwap UI Cleanup

**14 files changed** — migrated from SovSwap-specific theme tokens to global theme.

### Key Pattern: `sovswapTokens` → Global `theme`

Every SovSwap component was updated to use the global `colors`, `spacing`, `typography`, `borderRadius` from `../../theme` instead of the SovSwap-specific `sovswapColors`, `sovswapSpacing`, `sovswapType`.

### Files Changed

| File | Changes |
|------|---------|
| [`src/screens/sovswap/tabs/SwapTab.tsx`](src/screens/sovswap/tabs/SwapTab.tsx) | Removed market trends section, promo banner; 253 lines changed |
| [`src/screens/sovswap/tabs/MarketplaceTab.tsx`](src/screens/sovswap/tabs/MarketplaceTab.tsx) | 144 lines changed |
| [`src/screens/sovswap/tabs/RegistryTab.tsx`](src/screens/sovswap/tabs/RegistryTab.tsx) | 128 lines changed |
| [`src/screens/sovswap/tabs/CreateDaoTab.tsx`](src/screens/sovswap/tabs/CreateDaoTab.tsx) | 230 lines changed |
| [`src/screens/sovswap/SovSwapHomeScreen.tsx`](src/screens/sovswap/SovSwapHomeScreen.tsx) | 126 lines changed |
| [`src/screens/sovswap/SovSwapDaoDetailScreen.tsx`](src/screens/sovswap/SovSwapDaoDetailScreen.tsx) | 171 lines changed |
| [`src/screens/sovswap/SovSwapMarketDetailScreen.tsx`](src/screens/sovswap/SovSwapMarketDetailScreen.tsx) | 179 lines changed |
| [`src/screens/sovswap/theme/sovswapTokens.ts`](src/screens/sovswap/theme/sovswapTokens.ts) | 206 lines changed |
| [`src/components/organisms/SovSwap/SovDaoCard/SovDaoCard.tsx`](src/components/organisms/SovSwap/SovDaoCard/SovDaoCard.tsx) | Replaced `Text` from RN with `Text` from components |
| [`src/components/organisms/SovSwap/SovMarketCard/SovMarketCard.tsx`](src/components/organisms/SovSwap/SovMarketCard/SovMarketCard.tsx) | Same Text replacement |
| [`src/components/organisms/SovSwap/SovSectionHeader/SovSectionHeader.tsx`](src/components/organisms/SovSwap/SovSectionHeader/SovSectionHeader.tsx) | Full theme migration; removed `createSovSwapStyles` wrapper |
| [`src/components/organisms/SovSwap/SovTabMasthead/SovTabMasthead.tsx`](src/components/organisms/SovSwap/SovTabMasthead/SovTabMasthead.tsx) | Full theme migration; removed `android_ripple` |
| [`src/components/organisms/SovSwap/SovTokenPickerModal/SovTokenPickerModal.tsx`](src/components/organisms/SovSwap/SovTokenPickerModal/SovTokenPickerModal.tsx) | Replaced `Modal` with `View` absolute positioning; added border |

### Specific Changes in `SovSectionHeader`

```diff
- import { createSovSwapStyles, sovswapColors, sovswapSpacing, sovswapType } from ...
+ import { colors, spacing, typography } from '../../../../theme';

- const styles = createSovSwapStyles(() => StyleSheet.create({ ... }));
+ const styles = StyleSheet.create({ ... });

- backgroundColor: sovswapColors.paperInk,
+ // removed — no background color

- color: sovswapColors.paper,
+ color: colors.text_primary,
```

### Specific Changes in `SovTabMasthead`

```diff
- backgroundColor: sovswapColors.paper,
+ backgroundColor: colors.bg_darkest,

- borderBottomWidth: StyleSheet.hairlineWidth,
+ borderBottomWidth: 1,

- android_ripple={{ color: sovswapColors.ruleSoft, borderless: true }}
+ // removed

+ borderBottomWidth: 2,        // active tab indicator
+ borderBottomColor: 'transparent', // default
+ borderBottomColor: colors.primary, // active
```

### Specific Changes in `SovTokenPickerModal`

```diff
- <Modal visible={visible} transparent animationType="fade">
-   <Pressable style={styles.scrim} onPress={onClose}>
-     <Pressable style={styles.card} onPress={() => {}}>
+ if (!visible) return null;
+ <View style={StyleSheet.absoluteFill}>
+   <View style={styles.scrim}>
+     <Pressable style={styles.scrimClickArea} onPress={onClose} />
+     <View style={styles.card}>
```

---

## 10. Native Module Changes (Android/iOS)

### Android

#### Identity.kt
- Removed `buildAssetLaunch()` method (sovereign asset launch — M4 feature)
- Removed `assetIdHex` parameter from `buildDomainRegisterRequestWithFeePayment()`
- Simplified `fetchSovTokenId()`: removed SA-8 dual-write fallback (`/api/v1/assets` → `/api/v1/token/list`), now only uses `/api/v1/token/list`

#### LobbyAuth.kt
- Removed `ConcurrentHashMap` tracking of live OPAQUE handles
- Simplified `opaqueRegisterStart()`/`opaqueLoginStart()` — no longer track handles in sets
- Simplified `opaqueRegisterFinish()`/`opaqueLoginFinish()` — no longer check/remove from live sets
- Simplified `opaqueRegisterCancel()`/`opaqueLoginCancel()` — no longer check if handle was already released
- **Rationale**: The Rust side now handles double-free prevention; Kotlin tracking was redundant

#### NativeIdentityProvisioning.kt
- Removed `signAssetLaunchTransaction()` ReactMethod (entire method, ~120 lines)
- Removed `generateGrantKeypair()` ReactMethod
- Removed `signWithGrantSecretKey()` ReactMethod
- Removed `assetIdHex` parameter from domain registration
- Simplified `fetchSovTokenId()`: removed SA-8 dual-path logic

#### NativeQuicModule.kt
- Removed `quinnLiveByIdentity` map (live UHP handle reuse)
- Removed `StartAction` sealed class (was: `None`, `Handshake`, `ReuseLive`)
- Simplified `addToQueueAndDecideStart()` → `addToQueueAndShouldStart()` (returns Boolean)
- Simplified `drainQuinnQueue()`: removed `keepAlive` parameter, always closes handle after drain
- Removed `dropLiveAndRehandshake()` method
- Simplified `cancelAll()`: no longer closes live UHP handles
- Simplified `failQuinnQueue()`: no longer closes live handles

#### NativeQuicSessionModule.kt
- Removed `normalizeDid()` helper
- Simplified DID comparison: exact match instead of normalized
- Removed `sni` parameter from `QuicSession.open()`

#### QuicSession.kt
- Removed `sni` parameter from `open()` method
- Removed `lastError()` static method
- Removed `nativeSessionLastError()` JNI binding

#### Rust JNI (quic-jni)
- **`identity_bridge.rs`**: Removed `generate_grant_dilithium5_keypair()` and `sign_with_grant_secret_key()`
- **`identity_jni.rs`**: Removed `asset_id_hex` parameter from domain register JNI
- **`lib.rs`**: Removed `nativeGenerateGrantKeypair` and `nativeSignWithGrantSecretKey` JNI functions
- **`lobby_auth_jni.rs`**: Removed comments about double-free prevention
- **`quic_session_jni.rs`**: Removed `sni` parameter, `take_session_last_error()`, `nativeSessionLastError()`
- **`.cargo/config.toml`**: Removed hardcoded macOS NDK linker paths; added comment about dynamic linker config
- **`Cargo.toml`**: Updated comment about dependencies
- **`build-android.ps1`**: **New** — Windows PowerShell build script for Android (125 lines)
- **`build-lib-client-ios.sh`**: **Deleted** — was a convenience wrapper

#### Build Config
- **`android/build.gradle`**: Updated
- **`android/gradle.properties`**: Removed hardcoded `NODE_PATH` for macOS; added SQLite tmpdir comment; added comment about dynamic node path
- **`android/build-with-tmpdir.bat`**: **New** — Windows build script with SQLite temp dir fix

### iOS

#### NativeIdentityProvisioning
- **`.m`**: Removed `signAssetLaunchTransaction`, `generateGrantKeypair`, `signWithGrantSecretKey` RCT_EXTERN_METHOD declarations
- **`.swift`**: Removed `signAssetLaunchTransaction()` method (~120 lines), `generateGrantKeypair()` method, `signWithGrantSecretKey()` method; removed `assetIdHex` from domain registration

#### NativeQuicModule.swift
- Removed `quinnLiveByIdentity` dictionary
- Removed `AuthSessionBox` class
- Simplified `drainQuinnQueue()`: removed `keepAlive` parameter
- Removed `startFreshHandshake()` method (~60 lines)
- Removed `closeAllLiveAuthSessions()` method
- Simplified `cancelAll()`: no longer closes live sessions
- Simplified `failQuinnQueue()`: no longer closes live handles

#### QuicSession.swift
- Removed `sni` parameter from `open()`
- Removed `takeSessionLastError()` helper
- Removed `cQuicSessionLastError()` and `cQuicSessionLastErrorFree()` C bindings
- Simplified `QuicSessionError.openFailed` — no longer carries detail string

#### ZhtpClient.swift
- Removed `cDilithium5Keypair()` and `cDilithium5Sign()` C bindings
- Removed `cBuildAssetLaunch()` C binding
- Removed `generateGrantKeypair()` method
- Removed `signWithGrantSecretKey()` method
- Removed `buildAssetLaunch()` method (~90 lines)

#### Xcode Project
- `project.pbxproj`: Changed `DEVELOPMENT_TEAM` from `7GX9WC4VQY` to `P7QAGNGM38`; fixed file reference paths (added `name` attribute)
- `LaunchScreen.storyboard`: Updated toolsVersion, added deployment identifier, fixed label layout

#### Build Script
- `scripts/build-lib-client-ios.sh`: Removed `SOVN` monorepo name fallback; simplified to only use `The-Sovereign-Network`

---

## 11. UBS → UBS Rename

A global rename from "UBS" (Universal basic services) to "UBS" (Universal Basic Services).

### Files Changed

| File | Change |
|------|--------|
| [`src/config.ts`](src/config.ts) | `API_ENDPOINTS.ubs` → `API_ENDPOINTS.ubs`; path `/api/v1/ubs/claim` → `/api/v1/ubs/claim` |
| [`src/constants/index.ts`](src/constants/index.ts) | `SUCCESS_MESSAGES.UBI_CLAIMED` text: "UBS" → "UBS"; `TRANSACTION_TYPES.UBS` → `TRANSACTION_TYPES.UBS`; `WALLET_TYPES.UBS` → `WALLET_TYPES.UBS` |
| [`src/utils/colors.ts`](src/utils/colors.ts) | `getTransactionColor()` type: `'ubs'` → `'ubs'`; `getTransactionIcon()` type: `'ubs'` → `'ubs'`; `getWalletTypeIcon()` type: `'ubs'` → `'ubs'` |
| [`src/__mocks__/i18n.ts`](src/__mocks__/i18n.ts) | "UBS Eligible" → "UBS Eligible" |
| [`src/i18n/translations/en.ts`](src/i18n/translations/en.ts) | Various UBS → UBS string changes |
| [`src/i18n/translations/es.ts`](src/i18n/translations/es.ts) | Various UBS → UBS string changes |

---

## 12. AuthContext Refactor

**File**: [`src/context/AuthContext.tsx`](src/context/AuthContext.tsx)  
**Diff**: 277 lines changed

### Removed Imports

```diff
- import { publishKyberKeyBestEffort } from '../services/KyberKeyService';
- import { ingestEnvelopes, receivePending, resumeInboundOnForeground,
-   setSelfDid as setMessagingSelfDid, stopInboundSubscription,
- } from '../services/MessagingService';
- import { resubscribeIfOptedIn } from '../services/NotificationsService';
- import { fireDailyCheckin, fireWelcomeClaim } from '../services/RewardsService';
```

### Mock Service Changes

```diff
- export function setUseMockService(_value: boolean): void {
-   // Mock mode is disabled across all builds.
-   const enforcedValue = false;
+ export function setUseMockService(value: boolean): void {
+   const enforcedValue = __DEV__ ? value : false;
```

Mock mode is now **re-enabled for dev builds** (was hard-disabled). Production still forces `false`.

### Identity Restoration

The auth context no longer:
- Publishes Kyber keys after login
- Ingests message envelopes
- Resumes inbound messaging subscriptions
- Resubscribes to push notifications
- Fires daily check-in rewards
- Fires welcome claim rewards

---

## 13. StakeDaoModal — Stake Flow Activation

**File**: [`src/components/organisms/StakeDaoModal/StakeDaoModal.tsx`](src/components/organisms/StakeDaoModal/StakeDaoModal.tsx)  
**Diff**: 225 lines changed

### What Changed

The stake modal was previously a **disabled "Coming soon" placeholder**. It is now **fully functional**.

| Before | After |
|--------|-------|
| Submit button disabled, shows "Coming soon" | Submit button active, shows "Stake Now" |
| No `exchangeRate` prop | New `exchangeRate: number` prop |
| No `submitting` prop | New `submitting?: boolean` prop |
| Simple "You receive" preview with APY | "Distribution Breakdown" with two sections |
| No cap logic | 500 Hub Token monthly cap with "IDEAL STAKE" button |
| No warning about principal | Warning box: "You are swapping your principal" |

### New Math Logic

```typescript
const sovNeededForCap = 500 / exchangeRate;
const rawHubTokens = parsed * exchangeRate;
const hubTokensReceived = Math.min(rawHubTokens, 500);
const sovYield = parsed * (apy / 100) * (lockDays / 365);
const isOverCap = rawHubTokens > 500;
```

### New UI Elements

- **"MONTHLY LIMIT: 500 {symbol}"** badge below DAO description
- **"IDEAL STAKE: {n} SOV"** tappable label that auto-fills the amount
- **Distribution Breakdown** with two cards:
  1. "Immediate Swap" — shows Hub Tokens received (with cap warning)
  2. "Commitment Yield" — shows SOV yield from APY
- **Warning box**: "NOTE: You are swapping your principal..."

### Import Fixes

```diff
- import { Text } from '../../atoms/Text';
+ import { Text } from '../../atoms/Text/Text';
+ import { Column } from '../../atoms/Column/Column';
+ import { Row } from '../../atoms/Row/Row';
```

---

## 14. Token Types Cleanup (SA-8 Removal)

**File**: [`src/types/token.ts`](src/types/token.ts)  
**Diff**: 37 lines changed

### Removed

- `resolveAssetId()` helper function (SA-8 dual-write)
- `asset_id?` optional field from `TokenCreateResponse`
- `asset_id?` optional field from `TokenInfoResponse`
- `asset_id?` optional field from `TokenBalanceResponse`
- `asset_id?` optional field from `TokenListItem`
- All SA-8 dual-write documentation comments
- Comment about `token_id` from balances response (was: "asset_id ?? token_id")

### Simplified

All token types now use only `token_id` — the SA-8 migration (`asset_id` dual-write) has been fully reverted.

---

## 15. Config & Constants Changes

### [`src/config.ts`](src/config.ts)

```diff
- // Asset IDs are resolved at runtime from the chain registry
- // (GET /api/v1/assets). Do NOT hardcode IDs here — see
+ // Token IDs are resolved at runtime from the chain registry
+ // (GET /api/v1/token/list). Do NOT hardcode token IDs here — see

- // UBS endpoints
- ubs: {
-   claim: '/api/v1/ubs/claim',
+ // UBS endpoints
+ ubs: {
+   claim: '/api/v1/ubs/claim',
```

### [`src/constants/index.ts`](src/constants/index.ts)

- `SUCCESS_MESSAGES.UBI_CLAIMED`: "UBS claimed successfully" → "UBS claimed successfully"
- `TRANSACTION_TYPES.UBS` → `TRANSACTION_TYPES.UBS` (value: `'ubs'` → `'ubs'`)
- `WALLET_TYPES.UBS` → `WALLET_TYPES.UBS` (value: `'ubs'` → `'ubs'`)

### [`.env.example`](.env.example)

**New file** (23 lines) — environment configuration template with:
- `ZHTP_NODE_REGISTRY` — comma-separated node list
- `ZHTP_DEFAULT_NODE` — optional default node
- `THE_SOVEREIGN_NETWORK_PATH` — path to sibling monorepo

### [`src/i18n/translations/en.ts`](src/i18n/translations/en.ts)

24 lines changed — UBI→UBS renames, new translation strings for Developer Portal, DAO registration, etc.

### [`src/i18n/translations/es.ts`](src/i18n/translations/es.ts)

20 lines changed — same UBI→UBS renames in Spanish.

---

## 16. Documentation & Script Deletions

### Deleted Docs

| File | Lines | Content |
|------|-------|---------|
| `docs/CR-MSG-NODE-001-lib-client-uhp-session-parity.md` | 267 | Change request for UHP session handshake parity |
| `docs/sovswap-create-dao-fields.md` | 148 | SovSwap Create DAO fields reference |
| `docs/impl-plan.md` | — | Implementation plan (deleted in commit `b770eb3`) |

### Deleted Scripts

| File | Lines | Content |
|------|-------|---------|
| `scripts/diff-handshake-wire-bytes.sh` | 97 | Wire byte capture and diff tool for QUIC handshake |
| `android/app/src/main/rust/quic-jni/build-lib-client-ios.sh` | 6 | Convenience wrapper (deleted) |

### Deleted Config

| File | Lines | Content |
|------|-------|---------|
| `hive.yml` | 4 | Hive CI config (name + start command) |

---

## 17. Miscellaneous Changes

### `$null` File

A new file literally named `$null` was created at the repo root containing a git error message:
```
fatal: ambiguous argument ';': unknown revision or path not in the working tree.
Use '--' to separate paths from revisions, like this:
'git <command> [<revision>...] -- [<file>...]'
```
This appears to be an accidental artifact from a shell command — should be deleted.

### `App.tsx`

- Added `Logo` component to loading/error states
- Added `spacing` import from theme
- Added `padding: spacing.xl` to loading/error containers
- Changed title color from `colors.primary` to `colors.text_primary`
- Added `textAlign: 'center'` to title
- Changed hardcoded `marginTop: 16` to `marginTop: spacing.sm`

### `src/components/atoms/Input/Input.tsx`

```diff
- leftIcon?: string;
+ leftIcon?: string | React.ReactNode;
```
The `leftIcon` prop now accepts React nodes in addition to strings. Rendering logic updated to handle both types.

### `src/components/organisms/index.ts`

Removed exports for:
- `BublMiniWallet`, `BublTokenGlyph`, `BublMiniWalletProps`
- `ReleaseNotifyCard`, `ReleaseNotifyCardProps`

### `src/services/SovSwapMockData.ts`

145 lines changed — removed messaging-related mock data.

### `src/services/DomainService.ts`

29 lines changed — removed messaging references.

### `src/services/LobbyAuthService.ts`

11 lines changed — removed messaging references.

### `src/services/quic.ts`

21 lines changed — removed messaging references.

### `src/types/identity.ts`

3 lines changed — removed messaging references.

### `src/utils/colors.ts`

12 lines changed — UBI→UBS rename in transaction type unions.

### `__tests__/services/MockAuthService.test.ts`

6 lines changed — removed messaging references.

### `__tests__/services/MockDataService.test.ts`

6 lines changed — removed messaging references.

### `__tests__/utils/colors.test.ts`

8 lines changed — UBI→UBS rename.

---

## Summary: Change Categories by Risk

| # | Category | Risk | Files | Key Concern |
|---|----------|------|-------|-------------|
| 1 | Dashboard Rewrite | **Medium** | 1 | New animation system, removed features |
| 2 | SID Balance Shrink | Low | 1 | Visual regression |
| 3 | New Icons | Low | 14 | Additive only |
| 4 | HeaderBar Dropdown | **High** | 1 | Central navigation component |
| 5 | RootNavigator Routes | **High** | 1 | All screen routing |
| 6 | Developer Portal | Medium | 10 | New feature, needs navigation |
| 7 | Premium SID/DAO | Medium | 15 | New feature, touches services |
| 8 | Messaging Removal | **Very High** | ~100 | Touches nearly every file |
| 9 | SovSwap Cleanup | Low | 14 | Visual only |
| 10 | Native Modules | **High** | ~20 | Build-breaking potential |
| 11 | UBI→UBS Rename | Low | 6 | String replacement |
| 12 | AuthContext | Medium | 1 | Auth flow changes |
| 13 | StakeDaoModal | Medium | 1 | New financial logic |
| 14 | Token Types | Low | 1 | Type simplification |
| 15 | Config/Constants | Low | 4 | String/config changes |
| 16 | Docs/Scripts | Very Low | 5 | Deletions only |
| 17 | Misc | Low | ~10 | Minor fixes |