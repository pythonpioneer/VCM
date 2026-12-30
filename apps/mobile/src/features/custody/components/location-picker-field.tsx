import type { LocationListItem } from '@vcm/shared/contracts';
import { useState } from 'react';
import { Modal, Pressable, ScrollView, Text, View } from 'react-native';
import { useTheme } from '@/theme/theme-provider';
import { formatLocationType, useCustodyStyles } from './custody-ui';
import { makePickerStyles } from './picker-styles';

interface LocationPickerFieldProps {
	value: LocationListItem | undefined;
	locations: LocationListItem[];
	onSelect: (location: LocationListItem) => void;
	placeholder: string;
	disabled?: boolean;
	accessibilityLabel: string;
}

/**
 * Compact destination selector: the trigger shows only the chosen location,
 * and the full eligible list opens in a bottom-sheet modal on tap so the
 * custody form stays short on small screens.
 */
export function LocationPickerField({
	value,
	locations,
	onSelect,
	placeholder,
	disabled = false,
	accessibilityLabel,
}: LocationPickerFieldProps) {
	const { colors } = useTheme();
	const styles = useCustodyStyles();
	const pickerStyles = makePickerStyles(colors);
	const [isOpen, setIsOpen] = useState(false);

	function open() {
		if (!disabled) {
			setIsOpen(true);
		}
	}

	function close() {
		setIsOpen(false);
	}

	function selectLocation(location: LocationListItem) {
		onSelect(location);
		close();
	}

	return (
		<>
			<Pressable
				onPress={open}
				disabled={disabled}
				accessibilityRole="button"
				accessibilityLabel={
					value
						? `${accessibilityLabel}: ${value.name} (${value.code})`
						: accessibilityLabel
				}
				accessibilityState={{ expanded: isOpen, disabled }}
				style={({ pressed }) => [
					pickerStyles.trigger,
					disabled && styles.disabledButton,
					pressed && !disabled && styles.pressed,
				]}
			>
				<View style={pickerStyles.triggerCopy}>
					<Text
						style={value ? pickerStyles.triggerTitle : pickerStyles.placeholder}
						numberOfLines={1}
					>
						{value ? `${value.name} (${value.code})` : placeholder}
					</Text>
					<Text style={pickerStyles.triggerSub} numberOfLines={1}>
						{value
							? `${formatLocationType(value.type)} · Selected`
							: 'Tap to choose from the eligible locations'}
					</Text>
				</View>
				<Text
					style={pickerStyles.chevron}
					accessibilityElementsHidden
					importantForAccessibility="no"
				>
					▾
				</Text>
			</Pressable>

			<Modal visible={isOpen} transparent animationType="fade" onRequestClose={close}>
				<View style={pickerStyles.modalRoot}>
					<Pressable
						style={pickerStyles.backdrop}
						onPress={close}
						accessibilityRole="button"
						accessibilityLabel="Close destination list"
					/>
					<View style={pickerStyles.sheet} accessibilityViewIsModal>
						<View style={pickerStyles.sheetHeader}>
							<Text style={pickerStyles.sheetTitle} accessibilityRole="header">
								{placeholder}
							</Text>
							<Pressable
								onPress={close}
								accessibilityRole="button"
								accessibilityLabel="Close destination list"
								hitSlop={8}
								style={({ pressed }) => [
									pickerStyles.closeButton,
									pressed && styles.pressed,
								]}
							>
								<Text style={pickerStyles.closeButtonText}>✕</Text>
							</Pressable>
						</View>
						<Text style={styles.hintText}>
							{locations.length} eligible{' '}
							{locations.length === 1 ? 'location' : 'locations'}
						</Text>
						<ScrollView
							style={pickerStyles.list}
							contentContainerStyle={pickerStyles.listContent}
							keyboardShouldPersistTaps="handled"
						>
							{locations.map((location) => {
								const selected = location.id === value?.id;
								return (
									<Pressable
										key={location.id}
										onPress={() => selectLocation(location)}
										accessibilityRole="button"
										accessibilityLabel={`Select destination ${location.name} (${location.code})`}
										accessibilityState={{ selected }}
										style={({ pressed }) => [
											styles.optionRow,
											selected && styles.optionRowSelected,
											pressed && styles.pressed,
										]}
									>
										<Text style={styles.optionTitle}>
											{location.name} ({location.code})
										</Text>
										<Text style={styles.optionSub}>
											{formatLocationType(location.type)}
											{selected ? ' · Selected' : ''}
										</Text>
									</Pressable>
								);
							})}
						</ScrollView>
					</View>
				</View>
			</Modal>
		</>
	);
}
