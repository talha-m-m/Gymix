import React, { memo, useMemo } from 'react';
import { StyleSheet, View, type ViewStyle, type StyleProp } from 'react-native';
import Svg, { Path } from 'react-native-svg';
import { useColors } from '@/hooks/useColors';
import { getBodyPartColor, SLUG_TO_BODY_PART_ID } from '@/data/bodyParts';
import { bodyFront, bodyBack } from '@/data/bodyPaths';

export type BodySide = 'front' | 'back';

const BACK_SIDE_PARTS = new Set([
  'back',
  'traps',
  'hamstrings',
  'glutes',
  'calves',
]);

export function getBodySideForPart(bodyPartId: string): BodySide {
  return BACK_SIDE_PARTS.has(bodyPartId) ? 'back' : 'front';
}

const STRUCTURAL_SLUGS = new Set([
  'head', 'hair', 'feet', 'hands', 'knees', 'tibialis',
  'adductors', 'ankles',
]);

type BodyMapProps = {
  activeBodyPartIds?: string[];
  activeMuscles?: string[];
  selectedMuscles?: string[];
  onMusclePress?: (slug: string) => void;
  side?: BodySide;
  size?: number;
  style?: StyleProp<ViewStyle>;
};

export const BodyMap = memo(function BodyMap({
  activeBodyPartIds,
  activeMuscles,
  selectedMuscles,
  onMusclePress,
  side = 'front',
  size = 180,
  style,
}: BodyMapProps) {
  const colors = useColors();

  const active = useMemo(() => new Set(activeBodyPartIds ?? []), [activeBodyPartIds]);
  const fullBodyOn = active.has('fullbody');
  const activeMuscleSet = useMemo(() => new Set(activeMuscles ?? []), [activeMuscles]);
  const selectedSet = useMemo(() => new Set(selectedMuscles ?? []), [selectedMuscles]);

  const skinBase = colors.isDark ? '#C3CDDE' : '#D4A882';
  const skinShade = colors.isDark ? '#91A1BD' : '#B8845A';
  const hairColor = colors.isDark ? '#7486A5' : '#4A3020';
  const muscleStroke = colors.isDark ? '#35435C' : 'rgba(0,0,0,0.18)';
  const skinStroke = colors.isDark ? '#35435C' : 'rgba(0,0,0,0.10)';

  const zoneColor = (slug: string): string => {
    if (slug === 'hair') return hairColor;
    if (STRUCTURAL_SLUGS.has(slug)) return skinBase;
    const partId = SLUG_TO_BODY_PART_ID[slug];
    if (!partId) return skinBase;
    if (selectedSet.has(slug)) return getBodyPartColor(partId);
    if (activeMuscleSet.has(slug)) return getBodyPartColor(partId);
    if (fullBodyOn || active.has(partId)) return getBodyPartColor(partId);
    return skinShade;
  };

  const zoneOpacity = (slug: string): number => {
    if (colors.isDark) return 1;
    if (slug === 'hair') return 0.95;
    if (STRUCTURAL_SLUGS.has(slug)) return 0.9;
    const partId = SLUG_TO_BODY_PART_ID[slug];
    if (!partId) return 0.9;
    const isHighlighted =
      selectedSet.has(slug) ||
      activeMuscleSet.has(slug) ||
      fullBodyOn ||
      active.has(partId);
    return isHighlighted ? 1.0 : 0.85;
  };

  const zoneStroke = (slug: string): string => {
    if (STRUCTURAL_SLUGS.has(slug) || slug === 'hair') return skinStroke;
    return muscleStroke;
  };

  const bodyToRender = side === 'front' ? bodyFront : bodyBack;
  const viewBox = side === 'front'
    ? '25 45 685 1370'
    : '749 45 685 1370';

  return (
    <View style={[styles.wrap, style, { width: size, height: size * 2.0 }]}>
      <Svg width={size} height={size * 2.0} viewBox={viewBox}>
        {bodyToRender.map((bodyPart) => {
          const partColor = zoneColor(bodyPart.slug);
          const opacity   = zoneOpacity(bodyPart.slug);
          const stroke    = zoneStroke(bodyPart.slug);
          const paths: React.ReactNode[] = [];

          const isSelectable =
            !STRUCTURAL_SLUGS.has(bodyPart.slug) &&
            !!SLUG_TO_BODY_PART_ID[bodyPart.slug] &&
            !!onMusclePress;

          const renderPath = (d: string, key: string) =>
            paths.push(
              <Path
                key={key}
                d={d}
                fill={partColor}
                opacity={opacity}
                stroke={stroke}
                strokeWidth={colors.isDark ? 3 : 1}
                onPress={isSelectable ? () => onMusclePress!(bodyPart.slug) : undefined}
              />
            );

          bodyPart.path.common?.forEach((d, i) =>
            renderPath(d, `${bodyPart.slug}-common-${i}`)
          );
          bodyPart.path.left?.forEach((d, i) =>
            renderPath(d, `${bodyPart.slug}-left-${i}`)
          );
          bodyPart.path.right?.forEach((d, i) =>
            renderPath(d, `${bodyPart.slug}-right-${i}`)
          );

          return paths;
        })}
      </Svg>
    </View>
  );
}, (prev, next) => {
  return prev.side === next.side &&
         prev.size === next.size &&
         JSON.stringify(prev.activeBodyPartIds || []) === JSON.stringify(next.activeBodyPartIds || []) &&
         JSON.stringify(prev.activeMuscles || []) === JSON.stringify(next.activeMuscles || []) &&
         JSON.stringify(prev.selectedMuscles || []) === JSON.stringify(next.selectedMuscles || []);
});

const styles = StyleSheet.create({
  wrap: {
    alignItems: 'center',
    justifyContent: 'center',
  },
});
