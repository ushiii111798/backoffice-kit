'use client'

import { useEffect, useRef } from 'react'
import * as d3 from 'd3'

interface D3BarChartProps {
  data: Array<{ usageType: string; cost: number }>
  height?: number
}

export function D3BarChart({ data, height = 400 }: D3BarChartProps) {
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
    const margin = { top: 20, right: 30, bottom: 100, left: 60 }
    const innerWidth = width - margin.left - margin.right
    const innerHeight = height - margin.top - margin.bottom

    const svg = d3.select(svgRef.current).attr('width', width).attr('height', height)

    const g = svg.append('g').attr('transform', `translate(${margin.left},${margin.top})`)

    // Scales
    const xScale = d3
      .scaleBand()
      .domain(data.map((d) => d.usageType))
      .range([0, innerWidth])
      .padding(0.1)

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

    // Add axes
    const xAxis = d3
      .axisBottom(xScale)
      .tickFormat((d) => (d.length > 15 ? d.substring(0, 15) + '...' : d))

    const yAxis = d3.axisLeft(yScale).tickFormat((d) => formatYAxis(d as number))

    g.append('g')
      .attr('transform', `translate(0,${innerHeight})`)
      .call(xAxis)
      .selectAll('text')
      .style('font-size', '10px')
      .style('text-anchor', 'end')
      .attr('dx', '-.8em')
      .attr('dy', '.15em')
      .attr('transform', 'rotate(-45)')

    g.append('g').call(yAxis).selectAll('text').style('font-size', '12px')

    // Add grid lines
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

    // Add bars
    g.selectAll('.bar')
      .data(data)
      .enter()
      .append('rect')
      .attr('class', 'bar')
      .attr('x', (d) => xScale(d.usageType) || 0)
      .attr('width', xScale.bandwidth())
      .attr('y', (d) => yScale(d.cost))
      .attr('height', (d) => innerHeight - yScale(d.cost))
      .attr('fill', '#8884d8')
      .style('cursor', 'pointer')
      .on('mouseover', function (event, d) {
        d3.select(this).attr('fill', '#6366f1')

        // Remove any existing tooltips
        d3.selectAll('.bar-chart-tooltip').remove()

        // Create tooltip
        const tooltip = d3
          .select('body')
          .append('div')
          .attr('class', 'bar-chart-tooltip')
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
          .style('max-width', '300px')
          .style('opacity', '0').html(`
            <div style="font-weight: bold; color: #6366f1; margin-bottom: 4px;">${d.usageType}</div>
            <div style="font-weight: bold;">Cost: $${d.cost.toFixed(2)}</div>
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
        d3.select('.bar-chart-tooltip')
          .style('left', event.clientX + 10 + 'px')
          .style('top', event.clientY - 10 + 'px')
      })
      .on('mouseout', function () {
        d3.select(this).attr('fill', '#8884d8')
        d3.selectAll('.bar-chart-tooltip').remove()
      })
  }, [data, height])

  return (
    <div ref={containerRef} className="w-full">
      <svg ref={svgRef} className="w-full" style={{ height: height }} />
    </div>
  )
}
