import React from 'react';
import Svg, { Circle, Path, Rect } from 'react-native-svg';
import { colors } from '../../../theme';
import type { ViewStyle } from 'react-native';

export interface LockIconProps {
  size?: number;
  color?: string;
  style?: ViewStyle;
}

const LockIcon: React.FC<LockIconProps> = ({
  size = 20,
  color = colors.text_primary,
  style,
}) => {
  return (
    <Svg width={size} height={size} viewBox="0 0 24 24" style={style}>
      <Rect
        x="3"
        y="11"
        width="18"
        height="11"
        rx="2"
        ry="2"
        stroke={color}
        strokeWidth={2}
        fill="none"
      />
      <Path
        d="M7 11V7a5 5 0 0 1 10 0v4"
        stroke={color}
        strokeWidth={2}
        strokeLinecap="round"
        strokeLinejoin="round"
        fill="none"
      />
      <Circle cx="12" cy="16" r="1.5" fill={color} />
      <Path
        d="M12 16v2"
        stroke={color}
        strokeWidth={2}
        strokeLinecap="round"
      />
    </Svg>
  );
};

export default LockIcon;