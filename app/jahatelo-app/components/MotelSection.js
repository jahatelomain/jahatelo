import { useNavigation } from '@react-navigation/native';
import { FlatList, StyleSheet, Text, TouchableOpacity, View } from 'react-native';
import MotelCard from './MotelCard';
import MotelCardSmall from './MotelCardSmall';
import useTheme from '../hooks/useTheme';

export default function MotelSection({
 title,
 data = [],
 ctaText,
 ctaOnPress,
 type = 'small', // 'small' | 'large'
}) {
 const { colors } = useTheme();
 const navigation = useNavigation();

  if (!data.length) {
    return null;
  }

  const handleCardPress = (motel) => {
    navigation.navigate('MotelDetail', {
      motelSlug: motel.slug,
      motelId: motel.id,
    });
  };

  return (
    <View style={[styles.container, type === 'small' && { ...styles.cardBackground, backgroundColor: colors.card }]}>
      <View style={styles.header}>
        <Text style={[styles.title, { color: colors.text }]}>{title}</Text>
        {ctaText && (
          <TouchableOpacity onPress={ctaOnPress} style={[styles.ctaButton, { backgroundColor: colors.brandHighlight }]}>
            <Text style={[styles.ctaText, { color: colors.accent }]}>{ctaText}</Text>
          </TouchableOpacity>
        )}
      </View>

      {type === 'small' ? (
        <FlatList
          data={data}
          keyExtractor={(item) => item.id?.toString()}
          maxToRenderPerBatch={10}
          initialNumToRender={10}
          renderItem={({ item }) => (
            <MotelCardSmall motel={item} onPress={() => handleCardPress(item)} />
          )}
          horizontal
          showsHorizontalScrollIndicator={false}
          contentContainerStyle={{ paddingHorizontal: 12 }}
        />
      ) : (
        <View style={{ paddingHorizontal: 20 }}>
          {data.slice(0, 3).map((item) => ( // Mostrar solo 3 en la home
            <View key={item.id || item.slug} style={{ marginBottom: 16 }}>
              <MotelCard motel={item} onPress={() => handleCardPress(item)} />
            </View>
          ))}
        </View>
      )}
    </View>
  );
}

const styles = StyleSheet.create({
 container: {
 marginBottom: 24,
 },
 cardBackground: {
 borderRadius: 16,
 paddingVertical: 20,
 marginHorizontal: 20,
 },
 header: {
 flexDirection: 'row',
 alignItems: 'center',
 justifyContent: 'space-between',
 paddingHorizontal: 20,
 marginBottom: 16,
 },
 title: {
 fontSize: 22,
 fontWeight: '700',
 },
 ctaButton: {
 paddingHorizontal: 14,
 paddingVertical: 8,
 borderRadius: 20,
 },
 ctaText: {
 fontSize: 14,
 fontWeight: '600',
 },
});
