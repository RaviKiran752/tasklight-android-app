import React, { useCallback, useEffect, useMemo, useState } from 'react';
import {
  ActivityIndicator,
  Alert,
  FlatList,
  Pressable,
  RefreshControl,
  StatusBar,
  StyleSheet,
  Text,
  TextInput,
  View,
} from 'react-native';

const API = 'https://tasklight-todo.vercel.app';

type Task = {
  id: number;
  title: string;
  description: string;
  done: boolean;
  createdAt: string;
  updatedAt: string;
  doneAt: string | null;
};

type Counts = {
  total: number;
  open: number;
  done: number;
};

type Filter = 'all' | 'open' | 'done';

const FILTERS: Filter[] = ['all', 'open', 'done'];
const TITLE_MAX = 200;
const DESCRIPTION_MAX = 2000;

async function request<T>(path: string, init?: RequestInit): Promise<T> {
  const res = await fetch(`${API}${path}`, {
    ...init,
    headers: { 'Content-Type': 'application/json', ...(init?.headers ?? {}) },
  });
  if (res.status === 204) {
    return undefined as unknown as T;
  }
  const text = await res.text();
  const body = text ? JSON.parse(text) : null;
  if (!res.ok) {
    const message = body && typeof body.error === 'string' ? body.error : `HTTP ${res.status}`;
    throw new Error(message);
  }
  return body as T;
}

export default function App(): React.JSX.Element {
  const [tasks, setTasks] = useState<Task[]>([]);
  const [counts, setCounts] = useState<Counts>({ total: 0, open: 0, done: 0 });
  const [filter, setFilter] = useState<Filter>('all');
  const [title, setTitle] = useState('');
  const [description, setDescription] = useState('');
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const load = useCallback(
    async (nextFilter: Filter, mode: 'load' | 'refresh' = 'load') => {
      if (mode === 'load') setLoading(true);
      else setRefreshing(true);
      try {
        const data = await request<{ tasks: Task[]; counts: Counts }>(
          `/api/tasks?status=${nextFilter}`,
        );
        setTasks(data.tasks);
        setCounts(data.counts);
        setError(null);
      } catch (err) {
        setError(err instanceof Error ? err.message : 'Something went wrong');
      } finally {
        setLoading(false);
        setRefreshing(false);
      }
    },
    [],
  );

  useEffect(() => {
    void load(filter);
  }, [filter, load]);

  const onRefresh = useCallback(() => {
    void load(filter, 'refresh');
  }, [filter, load]);

  const canAdd = title.trim().length > 0 && !submitting;

  const addTask = useCallback(async () => {
    const nextTitle = title.trim();
    if (!nextTitle) return;
    if (nextTitle.length > TITLE_MAX) {
      Alert.alert('Title too long', `Keep the title under ${TITLE_MAX} characters.`);
      return;
    }
    if (description.length > DESCRIPTION_MAX) {
      Alert.alert('Description too long', `Keep it under ${DESCRIPTION_MAX} characters.`);
      return;
    }
    setSubmitting(true);
    try {
      await request('/api/tasks', {
        method: 'POST',
        body: JSON.stringify({ title: nextTitle, description }),
      });
      setTitle('');
      setDescription('');
      await load(filter);
    } catch (err) {
      Alert.alert('Could not add task', err instanceof Error ? err.message : 'Unknown error');
    } finally {
      setSubmitting(false);
    }
  }, [title, description, filter, load]);

  const toggleTask = useCallback(
    async (task: Task) => {
      try {
        await request(`/api/tasks/${task.id}`, {
          method: 'PATCH',
          body: JSON.stringify({ done: !task.done }),
        });
        await load(filter);
      } catch (err) {
        Alert.alert('Could not update task', err instanceof Error ? err.message : 'Unknown error');
      }
    },
    [filter, load],
  );

  const deleteTask = useCallback(
    (task: Task) => {
      Alert.alert('Delete task', `Delete "${task.title}"?`, [
        { text: 'Cancel', style: 'cancel' },
        {
          text: 'Delete',
          style: 'destructive',
          onPress: async () => {
            try {
              await request(`/api/tasks/${task.id}`, { method: 'DELETE' });
              await load(filter);
            } catch (err) {
              Alert.alert(
                'Could not delete task',
                err instanceof Error ? err.message : 'Unknown error',
              );
            }
          },
        },
      ]);
    },
    [filter, load],
  );

  const summary = useMemo(
    () => `${counts.open} open · ${counts.done} done · ${counts.total} total`,
    [counts],
  );

  const renderItem = ({ item }: { item: Task }) => (
    <View style={styles.card}>
      <Pressable
        accessibilityRole="button"
        accessibilityLabel={item.done ? `Mark "${item.title}" as open` : `Mark "${item.title}" as done`}
        onPress={() => void toggleTask(item)}
        style={styles.checkboxHit}
        hitSlop={8}
      >
        <View style={[styles.checkbox, item.done && styles.checkboxDone]}>
          {item.done ? <Text style={styles.checkboxMark}>✓</Text> : null}
        </View>
      </Pressable>
      <View style={styles.cardBody}>
        <Text style={[styles.taskTitle, item.done && styles.taskTitleDone]}>{item.title}</Text>
        {item.description ? (
          <Text style={[styles.taskDescription, item.done && styles.taskDescriptionDone]}>
            {item.description}
          </Text>
        ) : null}
      </View>
      <Pressable
        accessibilityRole="button"
        accessibilityLabel={`Delete "${item.title}"`}
        onPress={() => deleteTask(item)}
        style={styles.deleteHit}
        hitSlop={8}
      >
        <Text style={styles.deleteText}>✕</Text>
      </Pressable>
    </View>
  );

  return (
    <View style={styles.screen}>
      <StatusBar barStyle="light-content" backgroundColor="#4f46e5" />
      <View style={styles.header}>
        <Text style={styles.brand}>Tasklight</Text>
        <Text style={styles.summary}>{summary}</Text>
      </View>

      <View style={styles.form}>
        <TextInput
          style={styles.input}
          placeholder="What needs doing?"
          placeholderTextColor="#8b8b96"
          value={title}
          onChangeText={setTitle}
          maxLength={TITLE_MAX}
          returnKeyType="done"
          onSubmitEditing={() => void addTask()}
          editable={!submitting}
        />
        <TextInput
          style={[styles.input, styles.descriptionInput]}
          placeholder="Description (optional)"
          placeholderTextColor="#8b8b96"
          value={description}
          onChangeText={setDescription}
          maxLength={DESCRIPTION_MAX}
          multiline
          editable={!submitting}
        />
        <Pressable
          accessibilityRole="button"
          accessibilityState={{ disabled: !canAdd }}
          disabled={!canAdd}
          onPress={() => void addTask()}
          style={({ pressed }) => [
            styles.addButton,
            !canAdd && styles.addButtonDisabled,
            pressed && canAdd && styles.addButtonPressed,
          ]}
        >
          {submitting ? (
            <ActivityIndicator color="#ffffff" />
          ) : (
            <Text style={styles.addButtonText}>Add task</Text>
          )}
        </Pressable>
      </View>

      <View style={styles.tabs}>
        {FILTERS.map((f) => {
          const active = f === filter;
          return (
            <Pressable
              key={f}
              accessibilityRole="tab"
              accessibilityState={{ selected: active }}
              onPress={() => setFilter(f)}
              style={[styles.tab, active && styles.tabActive]}
            >
              <Text style={[styles.tabText, active && styles.tabTextActive]}>
                {f === 'all' ? 'All' : f === 'open' ? 'Open' : 'Done'}
              </Text>
            </Pressable>
          );
        })}
      </View>

      {loading ? (
        <View style={styles.center}>
          <ActivityIndicator size="large" color="#4f46e5" />
        </View>
      ) : error ? (
        <View style={styles.center}>
          <Text style={styles.errorText}>{error}</Text>
          <Pressable
            accessibilityRole="button"
            onPress={() => void load(filter)}
            style={styles.retryButton}
          >
            <Text style={styles.retryText}>Retry</Text>
          </Pressable>
        </View>
      ) : (
        <FlatList
          data={tasks}
          keyExtractor={(item) => String(item.id)}
          renderItem={renderItem}
          contentContainerStyle={styles.listContent}
          refreshControl={
            <RefreshControl refreshing={refreshing} onRefresh={onRefresh} tintColor="#4f46e5" />
          }
          ListEmptyComponent={
            <Text style={styles.empty}>
              {filter === 'done'
                ? 'Nothing done yet.'
                : filter === 'open'
                  ? 'No open tasks. Nice.'
                  : 'No tasks yet. Add your first one above.'}
            </Text>
          }
        />
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  screen: { flex: 1, backgroundColor: '#f4f6fb' },
  header: {
    backgroundColor: '#4f46e5',
    paddingHorizontal: 20,
    paddingTop: 20,
    paddingBottom: 16,
  },
  brand: { color: '#ffffff', fontSize: 26, fontWeight: '700' },
  summary: { color: '#e0e7ff', fontSize: 14, marginTop: 4 },
  form: { padding: 16, gap: 10 },
  input: {
    backgroundColor: '#ffffff',
    borderRadius: 10,
    borderWidth: 1,
    borderColor: '#dfe3ee',
    paddingHorizontal: 14,
    paddingVertical: 12,
    fontSize: 16,
    color: '#1b1b22',
  },
  descriptionInput: { minHeight: 56, textAlignVertical: 'top' },
  addButton: {
    backgroundColor: '#4f46e5',
    borderRadius: 10,
    paddingVertical: 14,
    alignItems: 'center',
    justifyContent: 'center',
    minHeight: 48,
  },
  addButtonPressed: { backgroundColor: '#4338ca' },
  addButtonDisabled: { backgroundColor: '#b9b9d6' },
  addButtonText: { color: '#ffffff', fontSize: 16, fontWeight: '600' },
  tabs: {
    flexDirection: 'row',
    paddingHorizontal: 16,
    gap: 8,
    paddingBottom: 8,
  },
  tab: {
    flex: 1,
    paddingVertical: 10,
    borderRadius: 8,
    backgroundColor: '#e6e9f5',
    alignItems: 'center',
  },
  tabActive: { backgroundColor: '#4f46e5' },
  tabText: { color: '#3c3c4a', fontSize: 15, fontWeight: '600' },
  tabTextActive: { color: '#ffffff' },
  listContent: { padding: 16, paddingTop: 8, gap: 10 },
  card: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    backgroundColor: '#ffffff',
    borderRadius: 12,
    padding: 14,
    gap: 12,
  },
  checkboxHit: { paddingTop: 2 },
  checkbox: {
    width: 26,
    height: 26,
    borderRadius: 13,
    borderWidth: 2,
    borderColor: '#4f46e5',
    alignItems: 'center',
    justifyContent: 'center',
  },
  checkboxDone: { backgroundColor: '#4f46e5' },
  checkboxMark: { color: '#ffffff', fontSize: 15, fontWeight: '700' },
  cardBody: { flex: 1 },
  taskTitle: { fontSize: 16, color: '#1b1b22', fontWeight: '600' },
  taskTitleDone: { color: '#8b8b96', textDecorationLine: 'line-through' },
  taskDescription: { fontSize: 14, color: '#4a4a57', marginTop: 3 },
  taskDescriptionDone: { color: '#a0a0ad' },
  deleteHit: { paddingHorizontal: 4, paddingVertical: 2 },
  deleteText: { color: '#c0392b', fontSize: 18, fontWeight: '700' },
  center: { flex: 1, alignItems: 'center', justifyContent: 'center', padding: 24, gap: 12 },
  errorText: { color: '#c0392b', fontSize: 15, textAlign: 'center' },
  retryButton: {
    backgroundColor: '#4f46e5',
    borderRadius: 8,
    paddingHorizontal: 20,
    paddingVertical: 10,
  },
  retryText: { color: '#ffffff', fontWeight: '600' },
  empty: { textAlign: 'center', color: '#8b8b96', marginTop: 40, fontSize: 15 },
});
