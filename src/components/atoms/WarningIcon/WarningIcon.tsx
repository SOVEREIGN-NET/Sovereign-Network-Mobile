import React from 'react';
import Svg, { Path } from 'react-native-svg';
import { colors } from '../../../theme';
import type { ViewStyle } from 'react-native';

export interface WarningIconProps {
  size?: number;
  color?: string;
  style?: ViewStyle;
}

const WarningIcon: React.FC<WarningIconProps> = ({
  size = 20,
  color = colors.text_primary,
  style,
}) => {
  return (
    <Svg width={size} height={size} viewBox="0 0 24 24" style={style}>
      <Path
        d="M10.29 3.86L1.82 18a2 2 0 0 0 1.71 3h16.94a2 2 0 0 0 1.71-3L13.71 3.86a2 2 0 0 0-3.42 0z"
        stroke={color}
        strokeWidth={2}
        strokeLinecap="round"
        strokeLinejoin="round"
        fill="none"
      />
      <Path
        d="M12 9v4"
        stroke={color}
        strokeWidth={2}
        strokeLinecap="round"
        fill="none"
      />
      <Path
        d="M12 17h.01"
        stroke={color}
        strokeWidth={2}
        strokeLinecap="round"
        strokeLinejoin="round"
        fill="none"
      />
    </Svg>
  );
};

export default WarningIcon;