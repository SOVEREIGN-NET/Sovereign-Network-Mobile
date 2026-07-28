import React from 'react';
import Svg, { Path } from 'react-native-svg';
import { colors } from '../../../theme';
import type { ViewStyle } from 'react-native';

export type ArrowDirection = 'left' | 'right' | 'up' | 'down' | 'up-right' | 'down-left';

export interface ArrowIconProps {
  size?: number;
  color?: string;
  direction?: ArrowDirection;
  style?: ViewStyle;
}

const ArrowIcon: React.FC<ArrowIconProps> = ({
  size = 20,
  color = colors.text_primary,
  direction = 'right',
  style,
}) => {
  const getPath = (): string => {
    switch (direction) {
      case 'right':
        return 'M8 4l6 6-6 6';
      case 'left':
        return 'M16 4l-6 6 6 6';
      case 'up':
        return 'M4 16l6-6 6 6';
      case 'down':
        return 'M4 8l6 6 6-6';
      case 'up-right':
        return 'M8 4h8v8M16 4L8 12';
      case 'down-left':
        return 'M8 16H0V8M0 16l8-8';
      default:
        return 'M8 4l6 6-6 6';
    }
  };

  return (
    <Svg width={size} height={size} viewBox="0 0 20 20" style={style}>
      <Path
        d={getPath()}
        stroke={color}
        strokeWidth={2}
        strokeLinecap="round"
        strokeLinejoin="round"
        fill="none"
      />
    </Svg>
  );
};

export default ArrowIcon;