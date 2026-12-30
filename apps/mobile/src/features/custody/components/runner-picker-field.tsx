import { useEffect, useState } from 'react';
import {
	ActivityIndicator,
	Modal,
	Pressable,
	ScrollView,
	Text,
	TextInput,
	View,
} from 'react-native';
import { useEmployees } from '@/features/employees/hooks/use-employees';
import { useTheme } from '@/theme/theme-provider';
import { useCustodyStyles } from './custody-ui';
import { makePickerStyles } from './picker-styles';

const SEARCH_DEBOUNCE_MS = 300;
const PICKER_ROW_LIMIT = 12;

interface RunnerPickerFieldProps {
	value: string;
	selectedLabel: string | undefined;
	onSelect: (id: string, label: string) => void;
	disabled?: boolean;
}

/**
 * Compact runner directory selector for ADMIN/OM sessions: only the chosen
 * runner is shown on the form, while search and the list of active runners
 * live inside a bottom-sheet modal. It is mounted conditionally so other roles
 * never call GET /employees.
 */
export function RunnerPickerField({
	value,
	selectedLabel,
	onSelect,
	disabled = false,
}: RunnerPickerFieldProps) {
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

	function selectRunner(id: string, label: string) {
		onSelect(id, label);
		close();
	}

	return (
		<View style={pickerStyles.root}>
			<Text style={styles.label}>Choose a runner (optional)</Text>
			<Pressable
				onPress={open}
				disabled={disabled}
				accessibilityRole="button"
				accessibilityLabel={
					selectedLabel
						? `Choose runner: ${selectedLabel}`
						: 'Choose runner from directory'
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
						style={selectedLabel ? pickerStyles.triggerTitle : pickerStyles.placeholder}
						numberOfLines={1}
					>
						{selectedLabel ?? 'Choose runner'}
					</Text>
					<Text style={pickerStyles.triggerSub} numberOfLines={1}>
						{selectedLabel
							? 'Selected runner · Tap to change'
							: 'Tap to search the active runner directory'}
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
						accessibilityLabel="Close runner list"
					/>
					<View style={pickerStyles.sheet} accessibilityViewIsModal>
						<View style={pickerStyles.sheetHeader}>
							<Text style={pickerStyles.sheetTitle} accessibilityRole="header">
								Choose runner
							</Text>
							<Pressable
								onPress={close}
								accessibilityRole="button"
								accessibilityLabel="Close runner list"
								hitSlop={8}
								style={({ pressed }) => [
									pickerStyles.closeButton,
									pressed && styles.pressed,
								]}
							>
								<Text style={pickerStyles.closeButtonText}>✕</Text>
							</Pressable>
						</View>
						<RunnerDirectorySearch
							value={value}
							disabled={disabled}
							onSelect={selectRunner}
							pickerStyles={pickerStyles}
						/>
					</View>
				</View>
			</Modal>
		</View>
	);
}

type PickerStyles = ReturnType<typeof makePickerStyles>;

/**
 * Mounted only while the modal is open so GET /employees is requested lazily
 * instead of on screen load.
 */
function RunnerDirectorySearch({
	value,
	disabled,
	onSelect,
	pickerStyles,
}: {
	value: string;
	disabled: boolean;
	onSelect: (id: string, label: string) => void;
	pickerStyles: PickerStyles;
}) {
	const { colors } = useTheme();
	const styles = useCustodyStyles();
	const [searchInput, setSearchInput] = useState('');
	const [debouncedSearch, setDebouncedSearch] = useState('');

	useEffect(() => {
		const timer = setTimeout(() => setDebouncedSearch(searchInput.trim()), SEARCH_DEBOUNCE_MS);
		return () => clearTimeout(timer);
	}, [searchInput]);

	const employeesQuery = useEmployees(debouncedSearch ? { search: debouncedSearch } : {});
	const runners = (employeesQuery.data?.employees ?? [])
		.filter((item) => item.role === 'RUNNER' && item.isActive)
		.slice(0, PICKER_ROW_LIMIT);

	return (
		<>
			<TextInput
				style={styles.input}
				value={searchInput}
				onChangeText={setSearchInput}
				placeholder="Search runners by name or email…"
				placeholderTextColor={colors.placeholder}
				autoCapitalize="none"
				autoCorrect={false}
				editable={!disabled}
				accessibilityLabel="Search runners"
			/>
			{employeesQuery.isLoading ? (
				<View style={{ flexDirection: 'row', gap: 8, alignItems: 'center' }}>
					<ActivityIndicator size="small" color={colors.accent} />
					<Text style={styles.hintText}>Loading runners…</Text>
				</View>
			) : employeesQuery.isError && employeesQuery.data === undefined ? (
				<Text style={styles.inlineError} accessibilityRole="alert">
					Runner directory unavailable. Scan the runner QR instead.
				</Text>
			) : runners.length === 0 ? (
				<Text style={styles.hintText}>No active runners found.</Text>
			) : (
				<ScrollView
					style={pickerStyles.list}
					contentContainerStyle={pickerStyles.listContent}
					keyboardShouldPersistTaps="handled"
				>
					{runners.map((runner) => {
						const selected = runner.id === value;
						return (
							<Pressable
								key={runner.id}
								onPress={() =>
									onSelect(runner.id, `${runner.name} (${runner.employeeCode})`)
								}
								accessibilityRole="button"
								accessibilityLabel={`Select runner ${runner.name}`}
								accessibilityState={{ selected }}
								style={({ pressed }) => [
									styles.optionRow,
									selected && styles.optionRowSelected,
									pressed && styles.pressed,
								]}
							>
								<Text style={styles.optionTitle}>{runner.name}</Text>
								<Text style={styles.optionSub}>
									{runner.employeeCode} · {runner.email}
								</Text>
							</Pressable>
						);
					})}
				</ScrollView>
			)}
		</>
	);
}
