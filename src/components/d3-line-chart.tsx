'use client'

import { useEffect, useRef } from 'react'
import * as d3 from 'd3'
import { formatInUserTimezone } from '@/lib/timezone'

interface D3LineChartProps {
  data: Array<{ date: string; cost: number; parsedDate: Date }>
  height?: number
  timezone?: string
}

export function D3LineChart({ data, height = 400, timezone = 'UTC' }: D3LineChartProps) {
  const svgRef = useRef<SVGSVGElement>(null)
  const containerRef = useRef<HTMLDivElement>(null)

  useEffect(() => {
    if (!data || data.length === 0 || !svgRef.current || !containerRef.current) return

    // Clear previous chart and tooltips
    d3.select(svgRef.current).selectAll('*').remove()
    d3.selectAll('.d3-tooltip').remove()

    // Get container width for responsive chart
    const containerWidth = containerRef.current.getBoundingClientRect().width
    const width = containerWidth

    // Set up dimensions and margins
    const margin = { top: 20, right: 30, bottom: 60, left: 60 }
    const innerWidth = width - margin.left - margin.right
    const innerHeight = height - margin.top - margin.bottom

    const svg = d3.select(svgRef.current).attr('width', width).attr('height', height)

    const g = svg.append('g').attr('transform', `translate(${margin.left},${margin.top})`)

    // Scales with exact data point alignment
    const xScale = d3
      .scaleTime()
      .domain(d3.extent(data, (d) => d.parsedDate) as [Date, Date])
      .range([0, innerWidth])

    const maxValue = d3.max(data, (d) => d.cost) || 0

    const yScale = d3
      .scaleLinear()
      .domain([0, maxValue * 1.1])
      .range([innerHeight, 0])

    // Format functions
    const formatYAxis = (value: number) => {
      if (value >= 1000000) {
        return `$${(value / 1000000).toFixed(1)}M`
      } else if (value >= 1000) {
        return `$${(value / 1000).toFixed(1)}K`
      } else if (value >= 1) {
        return `$${value.toFixed(0)}`
      } else {
        return `$${value.toFixed(2)}`
      }
    }

    // Add axes with exact data point alignment
    const xAxis = d3
      .axisBottom(xScale)
      .tickFormat((d) => d3.timeFormat('%m/%d')(d as Date))
      .tickValues(data.map((d) => d.parsedDate))

    const yAxis = d3.axisLeft(yScale).tickFormat((d) => formatYAxis(d as number))

    g.append('g')
      .attr('transform', `translate(0,${innerHeight})`)
      .call(xAxis)
      .selectAll('text')
      .style('font-size', '12px')

    g.append('g').call(yAxis).selectAll('text').style('font-size', '12px')

    // Add grid lines
    g.append('g')
      .attr('class', 'grid')
      .attr('transform', `translate(0,${innerHeight})`)
      .call(
        d3
          .axisBottom(xScale)
          .tickSize(-innerHeight)
          .tickFormat(() => '')
      )
      .selectAll('line')
      .style('stroke', '#e0e0e0')
      .style('stroke-dasharray', '3,3')

    g.append('g')
      .attr('class', 'grid')
      .call(
        d3
          .axisLeft(yScale)
          .tickSize(-innerWidth)
          .tickFormat(() => '')
      )
      .selectAll('line')
      .style('stroke', '#e0e0e0')
      .style('stroke-dasharray', '3,3')

    // Line generator
    const line = d3
      .line<(typeof data)[0]>()
      .x((d) => xScale(d.parsedDate))
      .y((d) => yScale(d.cost))
      .curve(d3.curveMonotoneX)

    // Add the line
    g.append('path')
      .datum(data)
      .attr('fill', 'none')
      .attr('stroke', '#8884d8')
      .attr('stroke-width', 2)
      .attr('d', line)

    // Add dots with hover effects
    g.selectAll('.dot')
      .data(data)
      .enter()
      .append('circle')
      .attr('class', 'dot')
      .attr('cx', (d) => xScale(d.parsedDate))
      .attr('cy', (d) => yScale(d.cost))
      .attr('r', 0)
      .attr('fill', '#8884d8')
      .on('mouseover', function (event, d) {
        d3.select(this).attr('r', 6)

        // Remove any existing tooltips
        d3.selectAll('.line-chart-tooltip').remove()

        // Create tooltip
        const tooltip = d3
          .select('body')
          .append('div')
          .attr('class', 'line-chart-tooltip')
          .style('position', 'fixed')
          .style('background', 'white')
          .style('border', '1px solid #ddd')
          .style('border-radius', '6px')
          .style('padding', '10px')
          .style('font-size', '12px')
          .style('font-family', 'system-ui, sans-serif')
          .style('box-shadow', '0 4px 6px rgba(0, 0, 0, 0.1)')
          .style('pointer-events', 'none')
          .style('z-index', '9999')
          .style('opacity', '0').html(`
            <div style="margin-bottom: 4px; font-weight: bold;">Date: ${formatInUserTimezone(d.parsedDate, timezone, 'yyyy-MM-dd')}</div>
            <div style="font-weight: bold; color: #8884d8;">Cost: $${d.cost.toFixed(2)}</div>
          `)

        // Position tooltip
        tooltip
          .style('left', event.clientX + 10 + 'px')
          .style('top', event.clientY - 10 + 'px')
          .transition()
          .duration(200)
          .style('opacity', '1')
      })
      .on('mousemove', function (event) {
        d3.select('.line-chart-tooltip')
          .style('left', event.clientX + 10 + 'px')
          .style('top', event.clientY - 10 + 'px')
      })
      .on('mouseout', function () {
        d3.select(this).attr('r', 0)
        d3.selectAll('.line-chart-tooltip').remove()
      })
  }, [data, height, timezone])

  return (
    <div ref={containerRef} className="w-full">
      <svg ref={svgRef} className="w-full" style={{ height: height }} />
    </div>
  )
}
