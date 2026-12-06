import React, { useEffect, useState } from 'react';
import { apiRequest } from '../api';
import { BarChart3, Heart, MessageSquare, Share2, Users, Sparkles, Clock } from 'lucide-react';

export default function AnalyticsPage() {
  const [data, setData] = useState(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    apiRequest('/api/analytics/creator')
      .then(setData)
      .catch(() => {})
      .finally(() => setLoading(false));
  }, []);

  if (loading) return <div className="card empty-state">Loading creator analytics...</div>;
  if (!data) return <div className="card empty-state">Unable to load analytics.</div>;

  const { summary, topPosts, dataAnalysis } = data;
  const maxEng = Math.max(1, ...topPosts.map((p) => p.engagement));
  const maxHourScore = Math.max(1, ...(dataAnalysis?.hourlyActivity || []).map((h) => h.score));

  return (
    <div className="analytics-page">
      <div className="card">
        <div className="vibes-title-wrap">
          <span className="vibes-icon-badge">
            <BarChart3 size={20} />
          </span>
          <div>
            <h2>Creator Analytics</h2>
            <p className="muted">Real-time engagement &amp; content performance</p>
          </div>
        </div>

        <div className="analytics-kpi-grid">
          <div className="kpi-card">
            <Users size={18} />
            <strong>{summary.followersCount}</strong>
            <span>Followers</span>
          </div>
          <div className="kpi-card">
            <Heart size={18} />
            <strong>{summary.totalReactions}</strong>
            <span>Reactions</span>
          </div>
          <div className="kpi-card">
            <MessageSquare size={18} />
            <strong>{summary.totalComments}</strong>
            <span>Comments</span>
          </div>
          <div className="kpi-card">
            <Share2 size={18} />
            <strong>{summary.totalShares}</strong>
            <span>Shares</span>
          </div>
        </div>
      </div>

      <div className="card">
        <h3 className="section-title">Content Mix ({summary.totalPosts} Total)</h3>
        <div className="analytics-mix-row">
          <span>Posts: <strong>{summary.byCategory.posts}</strong></span>
          <span>Fragments: <strong>{summary.byCategory.fragments}</strong></span>
          <span>Vibes: <strong>{summary.byCategory.vibes}</strong></span>
        </div>
      </div>

      <div className="card">
        <h3 className="section-title">Top Performing Content</h3>
        {topPosts.length === 0 ? (
          <p className="muted">Create posts, fragments, or vibes to see performance metrics.</p>
        ) : (
          <div className="top-posts-bars">
            {topPosts.map((p) => (
              <div key={p.id} className="perf-row">
                <div className="perf-label">
                  <span className={`category-tag tag-${p.category}`}>{p.category}</span>
                  <span>{p.content}</span>
                </div>
                <div className="perf-bar-wrap">
                  <div
                    className="perf-bar-fill"
                    style={{ width: `${Math.max(8, Math.round((p.engagement / maxEng) * 100))}%` }}
                  />
                </div>
                <span className="muted">{p.engagement} interactions</span>
              </div>
            ))}
          </div>
        )}
      </div>

      {dataAnalysis && (
        <>
          <div className="card ml-coach-card">
            <h3 className="section-title">
              <Sparkles size={18} /> AI Content Coach &amp; Prediction
            </h3>
            {dataAnalysis.aiCoach ? (
              <>
                <p className="ml-coach-text">{dataAnalysis.aiCoach.recommendation}</p>
                <div className="analytics-mix-row" style={{ marginTop: '10px' }}>
                  <span>Peak Hour: <strong>{dataAnalysis.aiCoach.bestHour}</strong></span>
                  <span>Best Format: <strong style={{ textTransform: 'capitalize' }}>{dataAnalysis.aiCoach.bestFormat}</strong></span>
                  <span>Top Mood: <strong style={{ textTransform: 'capitalize' }}>{dataAnalysis.aiCoach.bestMood}</strong></span>
                </div>
              </>
            ) : (
              <p className="muted">No audience activity yet. Publish posts or Vibes and gather real interactions to unlock AI Coach predictions.</p>
            )}
          </div>

          <div className="card">
            <h3 className="section-title">
              <Clock size={18} /> Audience Retention &amp; Skip Analysis
            </h3>
            <div className="ml-format-grid">
              {(dataAnalysis.formatBreakdown || []).map((f) => (
                <div key={f.format} className="kpi-card">
                  <strong style={{ textTransform: 'capitalize' }}>{f.format}s ({f.posts})</strong>
                  <span>Avg Dwell: <strong>{(f.avgDwellMs / 1000).toFixed(1)}s</strong></span>
                  <span>Completion: <strong>{f.completionRate}%</strong> · Skip: <strong>{f.skipRate}%</strong></span>
                </div>
              ))}
            </div>
          </div>

          <div className="card">
            <h3 className="section-title">24-Hour Audience Activity Curve</h3>
            <div className="ml-hourly-chart">
              {(dataAnalysis.hourlyActivity || []).map((h) => (
                <div key={h.hour} className="ml-hour-col" title={`${h.label}: score ${h.score}`}>
                  <div
                    className="ml-hour-bar"
                    style={{ height: h.score > 0 ? `${Math.max(8, Math.round((h.score / maxHourScore) * 100))}%` : '2px', opacity: h.score > 0 ? 1 : 0.25 }}
                  />
                  {h.hour % 4 === 0 && <span className="ml-hour-lbl">{h.hour}h</span>}
                </div>
              ))}
            </div>
          </div>
        </>
      )}
    </div>
  );
}
